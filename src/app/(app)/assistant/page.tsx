"use client";

import React, { useState } from "react";
import { Loader2, Send, Sparkles, User } from "lucide-react";
import { useAppData } from "@/components/providers/AppDataProvider";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

const SUGGESTIONS = [
  "How much did I invoice this month?",
  "Which invoices are overdue?",
  "How much payment is pending?",
  "Who are my top customers?",
  "Show my unpaid invoices.",
];

export default function AssistantPage() {
  const { invoices, isDemo } = useAppData();
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: "assistant",
      content:
        "Hi! I'm your Invoicely AI Business Assistant. Ask me anything about your invoices, pending payments, overdue bills, or top customers.",
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);

  const sendQuestion = async (q: string) => {
    const trimmed = q.trim();
    if (!trimmed || loading) return;

    setMessages((prev) => [...prev, { role: "user", content: trimmed }]);
    setInput("");
    setLoading(true);

    try {
      const res = await fetch("/api/ai/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: trimmed,
          demoInvoices: isDemo ? invoices : undefined,
        }),
      });
      const json = await res.json();
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: res.ok
            ? json.answer
            : json.error || "Sorry, I could not process that question.",
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: "Network error while contacting the AI assistant.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4 max-w-3xl mx-auto">
      <div>
        <h1 className="text-2xl font-bold text-[#0F172A] tracking-tight flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-[#2563EB]" />
          AI Business Assistant
        </h1>
        <p className="text-sm text-slate-500">
          Answers are grounded strictly in your own invoice database.
        </p>
      </div>

      {/* Suggestion Chips */}
      <div className="flex flex-wrap gap-2">
        {SUGGESTIONS.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => sendQuestion(s)}
            className="text-xs font-medium px-3 py-1.5 rounded-full bg-white border border-slate-200 text-slate-700 hover:border-[#2563EB] hover:text-[#2563EB] transition-colors cursor-pointer"
          >
            {s}
          </button>
        ))}
      </div>

      {/* Chat Messages */}
      <Card className="min-h-[380px] flex flex-col">
        <CardContent className="p-4 sm:p-5 flex-1 space-y-4 overflow-y-auto max-h-[55vh]">
          {messages.map((m, idx) => (
            <div
              key={idx}
              className={`flex gap-3 ${
                m.role === "user" ? "justify-end" : "justify-start"
              }`}
            >
              {m.role === "assistant" && (
                <div className="h-8 w-8 rounded-xl bg-blue-50 text-[#2563EB] flex items-center justify-center shrink-0">
                  <Sparkles className="h-4 w-4" />
                </div>
              )}
              <div
                className={`rounded-2xl px-4 py-3 text-sm whitespace-pre-line max-w-[85%] ${
                  m.role === "user"
                    ? "bg-[#2563EB] text-white"
                    : "bg-slate-100 text-slate-800"
                }`}
              >
                {m.content}
              </div>
              {m.role === "user" && (
                <div className="h-8 w-8 rounded-xl bg-slate-200 text-slate-700 flex items-center justify-center shrink-0">
                  <User className="h-4 w-4" />
                </div>
              )}
            </div>
          ))}
          {loading && (
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin text-[#2563EB]" />
              Analyzing your invoices...
            </div>
          )}
        </CardContent>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendQuestion(input);
          }}
          className="p-3 border-t border-slate-100 flex gap-2"
        >
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about overdue invoices, monthly revenue, pending payments..."
          />
          <Button type="submit" disabled={loading || !input.trim()}>
            <Send className="h-4 w-4" />
          </Button>
        </form>
      </Card>
    </div>
  );
}
