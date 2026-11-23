// Tabletop Command - Grounded Gemini Rules Referee API Route
// Powered by official @google/genai SDK (gemini-2.5-flash)

import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenAI } from '@google/genai';
import { searchRuleChunks } from '@/lib/ragData';
import { RefereeRequest, RefereeChatMessage } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    // Enforce Command Pro tier gate for Gemini LLM Rules Referee
    const userTier = req.headers.get('x-user-tier') || 'free';
    if (userTier !== 'pro') {
      return NextResponse.json(
        {
          error:
            'AI Rules Referee requires a Command Pro subscription. Free accounts can still play unlimited games and browse the static Rulebooks & Errata library.',
          requiresPro: true,
        },
        { status: 403 }
      );
    }

    const body: RefereeRequest = await req.json();
    const { gameSystem, question, activeContext, byokApiKey } = body;

    if (!question || !question.trim()) {
      return NextResponse.json(
        { error: 'Missing question in request.' },
        { status: 400 }
      );
    }

    // Determine API Key: BYOK from body or header, then server env fallback
    const headerKey = req.headers.get('x-gemini-api-key');
    const effectiveApiKey =
      (byokApiKey && byokApiKey.trim()) ||
      (headerKey && headerKey.trim()) ||
      process.env.GEMINI_API_KEY ||
      '';

    // RAG Hybrid Retrieval: Fetch top relevant rule chunks
    const retrievedChunks = searchRuleChunks(
      gameSystem,
      question,
      activeContext?.phaseOrStep
    );

    const ruleSnippets = retrievedChunks
      .map(
        (c, idx) =>
          `[Source ${idx + 1}: ${c.sourceDocument} - Section: ${c.sectionTitle} (Page ${c.pageNumber || 'N/A'})]\n${c.content}`
      )
      .join('\n\n');

    const systemName =
      gameSystem === 'w40k_11e'
        ? 'Warhammer 40,000 (11th Edition)'
        : 'StarCraft Tabletop Miniatures Game (TMG)';

    const systemInstruction = `You are "Tabletop Command", the official, impartial AI Rules Referee for tabletop miniatures gaming.
You are adjudicating a match of ${systemName}.

Your duty is to deliver concise, authoritative, and tournament-grounded rulings.
Always base your decision strictly on the provided Grounded Rulebook Excerpts and standard rules mechanics.
Cite the exact section and page number when available.

Format your response as a valid JSON object matching this TypeScript interface:
{
  "answer": "Clear, concise direct ruling explaining why the action is allowed, prohibited, or conditional.",
  "ruling": "ALLOWED" | "PROHIBITED" | "CONDITIONAL",
  "citation": {
    "sourceDocument": "Name of rulebook",
    "sectionTitle": "Section name",
    "pageNumber": number,
    "exactSnippet": "Exact sentence or key rule clause"
  },
  "tacticalAdvice": "Brief 1-sentence strategic note or reminder."
}`;

    const contextPrompt = `CURRENT MATCH CONTEXT:
- Game System: ${systemName}
- Battle Round: ${activeContext?.round || 1}
- Active Player: ${activeContext?.activePlayerName || 'Unknown'}
- Active Phase / Step: ${activeContext?.phaseOrStep || 'General Play'}
${activeContext?.selectedUnitName ? `- Selected Unit: ${activeContext.selectedUnitName}` : ''}
${activeContext?.targetUnitName ? `- Target Unit: ${activeContext.targetUnitName}` : ''}
${activeContext?.terrainNotes ? `- Terrain Context: ${activeContext.terrainNotes}` : ''}

GROUNDED RULEBOOK EXCERPTS:
${ruleSnippets}

PLAYER QUESTION:
"${question}"

Adjudicate this question now. Return only valid JSON.`;

    // If an API key is available, execute with Gemini 2.5 Flash
    if (effectiveApiKey) {
      try {
        const ai = new GoogleGenAI({ apiKey: effectiveApiKey });

        const response = await ai.models.generateContent({
          model: 'gemini-2.5-flash',
          contents: [
            {
              role: 'user',
              parts: [{ text: `${systemInstruction}\n\n${contextPrompt}` }],
            },
          ],
        });

        const rawText = response.text || '';
        // Extract JSON if wrapped in markdown blocks
        const jsonMatch = rawText.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          const parsed = JSON.parse(jsonMatch[0]);
          return NextResponse.json({
            success: true,
            refereeResponse: parsed,
            source: 'gemini-2.5-flash',
          });
        }

        // If response is plain text, package it into structured format
        return NextResponse.json({
          success: true,
          refereeResponse: {
            answer: rawText,
            ruling: 'CONDITIONAL',
            citation: {
              sourceDocument: retrievedChunks[0]?.sourceDocument || 'Core Rules',
              sectionTitle: retrievedChunks[0]?.sectionTitle || 'General Rules',
              pageNumber: retrievedChunks[0]?.pageNumber || 1,
              exactSnippet: retrievedChunks[0]?.content.slice(0, 150) + '...',
            },
            tacticalAdvice: 'Verify with tournament organizer or opponent table agreement.',
          },
          source: 'gemini-2.5-flash',
        });
      } catch (geminiError: any) {
        console.warn('Gemini API call failed, falling back to local grounded referee engine:', geminiError);
        // Fallback gracefully to Grounded Local RAG Referee
      }
    }

    // Local Grounded RAG Fallback (Zero-Cost / Offline Mode)
    // Synthesize response directly from the grounded rule chunks
    const primaryChunk = retrievedChunks[0];
    const fallbackAnswer = `Based on ${primaryChunk.sourceDocument} (${primaryChunk.sectionTitle}, p. ${primaryChunk.pageNumber || 'N/A'}):
${primaryChunk.content.split('\n')[0]}

Adjudication: Consult section "${primaryChunk.sectionTitle}". Models must strictly adhere to phase prerequisites before resolving this declaration.`;

    return NextResponse.json({
      success: true,
      refereeResponse: {
        answer: fallbackAnswer,
        ruling: 'CONDITIONAL',
        citation: {
          sourceDocument: primaryChunk.sourceDocument,
          sectionTitle: primaryChunk.sectionTitle,
          pageNumber: primaryChunk.pageNumber,
          exactSnippet: primaryChunk.content.slice(0, 180) + '...',
        },
        tacticalAdvice: 'You can connect your own free Gemini API key in Settings for live natural-language adjudications.',
      },
      source: 'grounded-local-rag',
    });
  } catch (error: any) {
    console.error('Referee API error:', error);
    return NextResponse.json(
      { error: error.message || 'Internal referee processing error.' },
      { status: 500 }
    );
  }
}
