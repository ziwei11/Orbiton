# Orbiton Developer Test - Cited Investor Q&A

A Next.js application implementing a Retrieval-Augmented Generation (RAG) system for investor Q&A based on company disclosures.

## Features

- **Public Q&A Interface**: Ask questions about companies using `/demo/[companySlug]`
- **RAG-Powered Answers**: Answers are grounded in actual document content with citations
- **Admin Review Panel**: Review and flag Q&A interactions at `/admin/review`
- **Vector Search**: Uses Supabase pgvector for semantic document retrieval
- **Confidence Scoring**: Answers include confidence scores based on retrieval quality

## Tech Stack

- **Frontend**: Next.js 16 (App Router), React 19, Tailwind CSS
- **Backend**: Next.js API Routes
- **Database**: Supabase (PostgreSQL + pgvector)
- **AI**: OpenAI GPT-4o-mini for answer generation, text-embedding-ada-002 for embeddings
- **Deployment**: Ready for Vercel/Netlify deployment

## Prerequisites

- Node.js 18+
- Supabase account and project
- OpenAI API key

## Setup Instructions

### 1. Clone and Install Dependencies

```bash
npm install
```

### 2. Environment Configuration

Copy the example environment file and fill in your credentials:

```bash
cp env.example .env.local
```

Fill in the following variables in `.env.local`:

```env
# Supabase Configuration
NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key

# OpenAI Configuration
OPENAI_API_KEY=your_openai_api_key
```

### 3. Database Setup

Run the Supabase migration to create the required tables:

1. Go to your Supabase project dashboard
2. Navigate to the SQL Editor
3. Copy and run the contents of `supabase/migrations/20240115000001_create_tables.sql`

This will create:
- `documents` table for storing document metadata
- `document_chunks` table for storing chunked content with embeddings
- `qa_logs` table for logging Q&A interactions
- Vector similarity search function `match_chunks`

### 4. Seed Data

Populate the database with sample documents and their embeddings:

```bash
npm run seed
```

This will:
- Insert sample documents for "example-co" and "tech-startup" companies
- Chunk documents into smaller pieces
- Generate embeddings using OpenAI
- Store everything in the database

### 5. Run the Development Server

```bash
npm run dev
```

Visit the application at `http://localhost:3000`

## Usage

### Public Q&A

Navigate to `/demo/example-co` or `/demo/tech-startup` to ask questions about the companies.

Example questions:
- "What is the company's primary asset?"
- "What are the main revenue sources?"
- "What is the company's market position?"

### Admin Review

Visit `/admin/review` to see all Q&A interactions, review answers, and flag inappropriate responses.

## API Endpoints

### POST `/api/qa`

Main Q&A endpoint that powers the RAG system.

**Request Body:**
```json
{
  "companySlug": "example-co",
  "question": "What is the company's primary asset?"
}
```

**Response:**
```json
{
  "answer": "Example Company's primary assets include their AI platform...",
  "citations": [
    {
      "doc_id": "uuid",
      "title": "Annual Report 2023",
      "chunk_id": "uuid",
      "snippet": "Our primary assets include...",
      "score": 0.89
    }
  ],
  "confidence": 0.87,
  "debug": {
    "retrieval_ms": 45,
    "llm_ms": 320
  }
}
```

## Architecture Decisions

### RAG Implementation
- Uses vector similarity search for document retrieval
- Implements confidence thresholds to prevent low-quality answers
- Forces citation requirements in the LLM prompt
- Logs all interactions for review and improvement

### Data Chunking
- Documents are split into ~800 character chunks
- Overlapping chunks could improve continuity (future enhancement)
- Chunk size balances context window and specificity

### Safety Measures
- Fallback responses for low-confidence queries
- Explicit prompt instructions against hallucination
- Admin review system for quality control

## Assumptions Made

1. **Single-tenant isolation**: Company data is isolated by `company_slug` field
2. **Document availability**: Documents are pre-processed and available in the database
3. **Embedding model**: Using OpenAI's text-embedding-ada-002 (1536 dimensions)
4. **LLM choice**: GPT-4o-mini provides good balance of cost and quality
5. **No authentication**: Admin pages don't require authentication as specified

## Potential Improvements

### With More Time
1. **Streaming responses**: Implement streaming for better UX
2. **Advanced chunking**: Use semantic chunking instead of fixed-size chunks
3. **Reranking**: Add cross-encoders for better retrieval quality
4. **Caching**: Cache frequent queries and embeddings
5. **Authentication**: Add proper admin authentication
6. **Document upload**: Allow admins to upload new documents
7. **Better UI**: Enhanced styling and responsiveness
8. **Metrics**: Add analytics for Q&A performance
9. **Rate limiting**: Protect against abuse
10. **Error handling**: More robust error handling and retries

### Production Considerations
1. **Vector database**: Consider Pinecone or Weaviate for larger scale
2. **Monitoring**: Add logging and monitoring for production
3. **Testing**: Comprehensive unit and integration tests
4. **Security**: Input validation and sanitization
5. **Performance**: Query optimization and database indexing

## File Structure

```
src/
├── app/
│   ├── api/qa/route.ts          # RAG API endpoint
│   ├── demo/[companySlug]/       # Public Q&A pages
│   │   └── page.tsx
│   └── admin/review/             # Admin review page
│       └── page.tsx
├── lib/
│   ├── supabase.ts               # Client-side Supabase client
│   ├── supabase-server.ts        # Server-side Supabase client
│   └── supabase-admin.ts         # Admin Supabase client
scripts/
├── seed-data.ts                  # Database seeding script
supabase/
└── migrations/                   # Database migrations
    └── 20240115000001_create_tables.sql
```

## License

This project is for demonstration purposes as part of the Orbiton developer test.