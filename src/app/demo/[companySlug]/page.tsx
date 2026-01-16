'use client';

import { useState } from 'react';
import { useParams } from 'next/navigation';

interface Citation {
  doc_id: string;
  title: string;
  chunk_id: string;
  snippet: string;
  score: number;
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

export default function QAPage() {
  const params = useParams();
  const companySlug = params.companySlug as string;

  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [citations, setCitations] = useState<Citation[]>([]);
  const [confidence, setConfidence] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!question.trim()) return;

    setIsLoading(true);
    setError('');
    setAnswer('');
    setCitations([]);
    setConfidence(0);

    try {
      const response = await fetch('/api/qa', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          companySlug,
          question: question.trim(),
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to get answer');
      }

      const data: QAResponse = await response.json();

      setAnswer(data.answer);
      setCitations(data.citations);
      setConfidence(data.confidence);
    } catch (err) {
      setError('Failed to get answer. Please try again.');
      console.error('QA error:', err);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">
            Investor Q&A
          </h1>
          <p className="text-lg text-gray-600">
            Ask questions about {companySlug} based on their public disclosures
          </p>
        </div>

        {/* Question Form */}
        <div className="bg-white rounded-lg shadow-sm border p-6 mb-6">
          <form onSubmit={handleSubmit}>
            <div className="mb-4">
              <label htmlFor="question" className="block text-sm font-medium text-gray-700 mb-2">
                Your Question
              </label>
              <textarea
                id="question"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="e.g., What is the company's primary revenue source?"
                className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 resize-none"
                rows={3}
                required
              />
            </div>
            <button
              type="submit"
              disabled={isLoading || !question.trim()}
              className="w-full bg-blue-600 text-white py-2 px-4 rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isLoading ? 'Getting Answer...' : 'Ask Question'}
            </button>
          </form>
        </div>

        {/* Error Message */}
        {error && (
          <div className="bg-red-50 border border-red-200 rounded-md p-4 mb-6">
            <p className="text-red-800">{error}</p>
          </div>
        )}

        {/* Answer Section */}
        {answer && (
          <div className="bg-white rounded-lg shadow-sm border p-6 mb-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-semibold text-gray-900">Answer</h2>
              <div className="text-sm text-gray-500">
                Confidence: {confidence.toFixed(1)}%
              </div>
            </div>
            <div className="prose prose-gray max-w-none">
              <p className="text-gray-700 whitespace-pre-wrap">{answer}</p>
            </div>
          </div>
        )}

        {/* Citations Section */}
        {citations.length > 0 && (
          <div className="bg-white rounded-lg shadow-sm border p-6">
            <h2 className="text-xl font-semibold text-gray-900 mb-4">
              Sources ({citations.length})
            </h2>
            <div className="space-y-4">
              {citations.map((citation) => (
                <div key={citation.chunk_id} className="border-l-4 border-blue-500 pl-4">
                  <div className="flex items-start justify-between mb-2">
                    <h3 className="text-lg font-medium text-gray-900">
                      {citation.title}
                    </h3>
                    <div className="text-sm text-gray-500 ml-4">
                      Score: {(citation.score * 100).toFixed(1)}%
                    </div>
                  </div>
                  <p className="text-gray-600 text-sm italic">
                    &ldquo;{citation.snippet}&rdquo;
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Loading State */}
        {isLoading && (
          <div className="text-center py-8">
            <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
            <p className="mt-2 text-gray-600">Analyzing documents and generating answer...</p>
          </div>
        )}
      </div>
    </div>
  );
}