import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';

// Load environment variables from .env.local (if present) or .env
const envFile = fs.existsSync(path.resolve(process.cwd(), '.env.local'))
  ? path.resolve(process.cwd(), '.env.local')
  : path.resolve(process.cwd(), '.env');
dotenv.config({ path: envFile });

import { createAdminClient } from '../src/lib/supabase-admin';
import OpenAI from 'openai';

// Initialize clients
const supabase = createAdminClient();

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY!,
});

// No inline example documents — seed only uses real public disclosure URLs.
const sampleDocuments: any[] = [];

// Real company disclosures (will attempt to fetch text from the URL)
const realDocuments = [
  {
    company_slug: 'apple',
    title: 'Apple 2023 10-K (SEC)',
    url: 'https://investor.apple.com/sec-filings/default.aspx',
    content: '' // will fetch at runtime
  },
  {
    company_slug: 'microsoft',
    title: 'Microsoft 2023 10-K (SEC)',
    url: 'https://www.microsoft.com/investor',
    content: ''
  },
  {
    company_slug: 'alphabet',
    title: 'Alphabet 2023 10-K (SEC)',
    url: 'https://abc.xyz/investor/',
    content: ''
  },
  {
    company_slug: 'amazon',
    title: 'Amazon 2023 10-K (SEC)',
    url: 'https://ir.aboutamazon.com/',
    content: ''
  }
  ,
  {
    company_slug: 'tesla',
    title: 'Tesla Investor Relations',
    url: 'https://ir.tesla.com/',
    content: ''
  },
  {
    company_slug: 'meta',
    title: 'Meta Platforms Investor Relations',
    url: 'https://investor.fb.com/',
    content: ''
  },
  {
    company_slug: 'nvidia',
    title: 'NVIDIA Investor Relations',
    url: 'https://investor.nvidia.com/',
    content: ''
  },
  {
    company_slug: 'netflix',
    title: 'Netflix Investor Relations',
    url: 'https://ir.netflix.net/',
    content: ''
  }
];

// Only seed the real documents (no inline examples)
const documentsToSeed = realDocuments;
// Function to chunk text into smaller pieces
function chunkText(text: string, chunkSize: number = 1000): string[] {
  const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 0);
  const chunks: string[] = [];
  let currentChunk = '';

  for (const sentence of sentences) {
    const trimmedSentence = sentence.trim();
    if (!trimmedSentence) continue;

    if (currentChunk.length + trimmedSentence.length > chunkSize) {
      if (currentChunk) {
        chunks.push(currentChunk.trim());
        currentChunk = '';
      }
    }

    currentChunk += (currentChunk ? ' ' : '') + trimmedSentence + '.';
  }

  if (currentChunk) {
    chunks.push(currentChunk.trim());
  }

  return chunks.filter(chunk => chunk.length > 50); // Filter out very small chunks
}

// Function to generate embeddings
async function generateEmbedding(text: string): Promise<number[]> {
  const response = await openai.embeddings.create({
    model: 'text-embedding-ada-002',
    input: text,
    encoding_format: 'float',
  });

  return response.data[0].embedding;
}

async function seedData() {
  console.log('Starting data seeding...');

  for (const doc of documentsToSeed) {
    console.log(`Processing document: ${doc.title}`);

    // Insert document
    const { data: documentData, error: docError } = await supabase
      .from('documents')
      .insert({
        company_slug: doc.company_slug,
        title: doc.title,
        url: doc.url,
      })
      .select()
      .single();

    if (docError) {
      console.error('Error inserting document:', docError);
      continue;
    }

    console.log(`Inserted document: ${documentData.id}`);

    // Prepare content: use inline content if present, otherwise try to fetch from URL
    let content = doc.content || '';
    if ((!content || content.trim().length < 50) && doc.url) {
      try {
        console.log(`Fetching content from URL: ${doc.url}`);
        const res = await fetch(doc.url);
        if (res.ok) {
          content = await res.text();
        } else {
          console.warn(`Failed to fetch ${doc.url}: ${res.status} ${res.statusText}`);
        }
      } catch (fetchErr) {
        console.error(`Error fetching ${doc.url}:`, fetchErr);
      }
    }

    if (!content || content.trim().length < 50) {
      console.warn(`Skipping document "${doc.title}" because no usable content was found.`);
      continue;
    }

    // Chunk the content
    const chunks = chunkText(content, 800);
    console.log(`Created ${chunks.length} chunks`);

    // Generate embeddings and insert chunks
    for (let i = 0; i < chunks.length; i++) {
      const chunk = chunks[i];
      console.log(`Processing chunk ${i + 1}/${chunks.length}`);

      try {
        const embedding = await generateEmbedding(chunk);

        const { error: chunkError } = await supabase
          .from('document_chunks')
          .insert({
            doc_id: documentData.id,
            company_slug: doc.company_slug,
            content: chunk,
            embedding: embedding,
          });

        if (chunkError) {
          console.error('Error inserting chunk:', chunkError);
        } else {
          console.log(`Inserted chunk ${i + 1}`);
        }
      } catch (error) {
        console.error(`Error processing chunk ${i + 1}:`, error);
      }
    }
  }

  console.log('Data seeding completed!');
}

// Run the seed function
seedData().catch(console.error);