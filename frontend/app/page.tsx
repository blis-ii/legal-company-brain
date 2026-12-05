"use client";
import { useState } from "react";

type Source = { title: string; location: string; excerpt: string };
type Answer = { answer: string; sources: Source[] };

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

export default function Home() {
  const [question, setQuestion] = useState("");
  const [result, setResult] = useState<Answer | null>(null);
  const [loading, setLoading] = useState(false);

  async function ask(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const r = await fetch(`${API}/ask`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question }),
      });
      setResult(await r.json());
    } finally {
      setLoading(false);
    }
  }

  return (
    <main>
      <h1>BLIS II</h1>
      <form onSubmit={ask} style={{ display: "flex", gap: 8 }}>
        <input
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Pergunte sobre um contrato, parecer ou política interna…"
          style={{ flex: 1, padding: 8 }}
        />
        <button disabled={loading || !question}>{loading ? "…" : "Perguntar"}</button>
      </form>
      {result && (
        <section>
          <p>{result.answer}</p>
          <h3>Fontes</h3>
          <ol>
            {result.sources.map((s, i) => (
              <li key={i}>
                <strong>{s.title}</strong> ({s.location})
                <blockquote>{s.excerpt}</blockquote>
              </li>
            ))}
          </ol>
        </section>
      )}
    </main>
  );
}
