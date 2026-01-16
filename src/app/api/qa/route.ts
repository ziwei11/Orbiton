import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase-admin';
import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY!,
});

interface QARequest {
  companySlug: string;
  question: string;
}

interface Citation {
  doc_id: string;
  title: string;
  chunk_id: string;
  snippet: string;
  score: number;
}

interface ChunkResult {
  chunk_id: string;
  doc_id: string;
  title: string;
  content: string;
  similarity: number;
}

interface QAResponse {
  answer: string;
  citations: Citation[];
  confidence: number;
  debug: {
    retrieval_ms: number;
    llm_ms: number;
  };
}

export async function POST(request: NextRequest) {
  try {
    const body: QARequest = await request.json();
    const { companySlug, question } = body;

    if (!companySlug || !question) {
      return NextResponse.json(
        { error: 'Missing required fields: companySlug and question' },
        { status: 400 }
      );
    }

    const supabase = createAdminClient();

    // Step 1: Generate embedding for the question
    const questionEmbedding = await openai.embeddings.create({
      model: 'text-embedding-ada-002',
      input: question,
      encoding_format: 'float',
    });

    const embedding = questionEmbedding.data[0].embedding;

    // Step 2: Retrieve relevant document chunks using vector similarity
    const retrievalStart = Date.now();

    const { data: chunks, error: retrievalError } = await supabase.rpc('match_chunks', {
      query_embedding: embedding,
      match_threshold: 0.7, // Minimum similarity score
      match_count: 5, // Number of chunks to retrieve
      company_slug_filter: companySlug
    }) as { data: ChunkResult[] | null; error: Error | null };

    const retrievalTime = Date.now() - retrievalStart;

    if (retrievalError) {
      console.error('Retrieval error:', retrievalError);
      return NextResponse.json(
        { error: 'Failed to retrieve relevant information' },
        { status: 500 }
      );
    }

    // Step 3: Check if we have enough relevant information
    if (!chunks || chunks.length === 0) {
      const fallbackResponse: QAResponse = {
        answer: "I don't have enough information in the provided disclosures to answer that.",
        citations: [],
        confidence: 0.0,
        debug: {
          retrieval_ms: retrievalTime,
          llm_ms: 0
        }
      };

      // Log the interaction
      await supabase.from('qa_logs').insert({
        company_slug: companySlug,
        question,
        answer: fallbackResponse.answer,
        citations: fallbackResponse.citations,
        confidence: fallbackResponse.confidence,
        flagged: false
      });

      return NextResponse.json(fallbackResponse);
    }

    // Step 4: Prepare context from retrieved chunks
    const context = chunks
      .map((chunk: ChunkResult) => `[Document: ${chunk.title}]\n${chunk.content}`)
      .join('\n\n');

    // Step 5: Construct RAG prompt
    const prompt = `You are an investor relations assistant. Answer the following question using ONLY the information provided in the context below. If the question cannot be answered using the provided context, say "I don't have enough information in the provided disclosures to answer that."

Context:
${context}

Question: ${question}

Instructions:
- Answer based ONLY on the provided context
- Include specific citations to the source documents
- Do not make assumptions or use external knowledge
- If uncertain, err on the side of not answering
- Keep the answer concise but comprehensive
- Format citations as [Document Title] when referencing specific information

Answer:`;

    // Step 6: Generate answer using OpenAI
    const llmStart = Date.now();

    const completion = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [{ role: 'user', content: prompt }],
      max_tokens: 1000,
      temperature: 0.1, // Low temperature for factual responses
    });

    const llmTime = Date.now() - llmStart;
    const answer = completion.choices[0].message.content || '';

    // Step 7: Calculate confidence based on retrieval scores
    const avgScore = chunks.reduce((sum: number, chunk: ChunkResult) => sum + chunk.similarity, 0) / chunks.length;
    const confidence = Math.min(avgScore * 100, 100); // Convert to percentage

    // Step 8: Format citations
    const citations: Citation[] = chunks.map((chunk: ChunkResult) => ({
      doc_id: chunk.doc_id,
      title: chunk.title,
      chunk_id: chunk.chunk_id,
      snippet: chunk.content.substring(0, 200) + (chunk.content.length > 200 ? '...' : ''),
      score: chunk.similarity
    }));

    // Step 9: Log the interaction
    await supabase.from('qa_logs').insert({
      company_slug: companySlug,
      question,
      answer,
      citations,
      confidence,
      flagged: false
    });

    const response: QAResponse = {
      answer,
      citations,
      confidence,
      debug: {
        retrieval_ms: retrievalTime,
        llm_ms: llmTime
      }
    };

    return NextResponse.json(response);

  } catch (error) {
    console.error('QA API error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}