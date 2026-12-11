"use client";

const SUGGESTIONS = [
  "Who needs recovery today?",
  "Show athletes with active alerts",
  "Compare the U17 group on distance",
  "How did the team perform this week?",
];

interface ChatSuggestionsProps {
  onSelect: (text: string) => void;
}

export default function ChatSuggestions({ onSelect }: ChatSuggestionsProps) {
  return (
    <div className="flex flex-col items-center gap-2 py-8 px-4">
      <p className="text-af-muted text-xs mb-2">Try a suggestion:</p>
      {SUGGESTIONS.map((s) => (
        <button
          key={s}
          onClick={() => onSelect(s)}
          className="w-full text-left text-sm px-3 py-2 rounded-xl border border-af-border bg-af-surface hover:bg-af-elevated hover:border-af-border-strong transition-colors text-af-text"
        >
          {s}
        </button>
      ))}
    </div>
  );
}
