import { useState } from 'react';
import { Link } from 'react-router-dom';
import { MessageSquare, Send, Sparkles, X, ShieldAlert } from 'lucide-react';
import { api } from '@/services/api';
import { formatCurrency } from '@/utils/format';

interface AssistantReply {
  mode: 'gemini' | 'rule-based';
  notice: string;
  reply: string;
  recommendations: Array<{
    id: string;
    name: string;
    categoryName: string;
    price: number;
    isVeg: boolean;
    spiceLevel: string;
    slug: string;
    reason: string;
  }>;
  activeOffers: Array<{ title: string; description: string }>;
  allergenDisclaimer: string;
}

interface ChatTurn {
  role: 'user' | 'assistant';
  text: string;
  data?: AssistantReply;
}

export function FoodAssistantWidget() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [dietary, setDietary] = useState<'all' | 'veg' | 'non-veg'>('all');
  const [budgetMax, setBudgetMax] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [turns, setTurns] = useState<ChatTurn[]>([
    {
      role: 'assistant',
      text: 'Ask me for dish recommendations, meal pairings, vegetarian choices, spice levels, or active offers from today’s live kitchen menu.',
    },
  ]);

  const sendMessage = async (promptText?: string) => {
    const query = (promptText ?? input).trim();
    if (!query || loading) return;

    setTurns((prev) => [...prev, { role: 'user', text: query }]);
    if (!promptText) setInput('');
    setLoading(true);

    try {
      const data = await api.post<AssistantReply>('/assistant/chat', {
        message: query,
        dietaryPreference: dietary,
        budgetMax: budgetMax ? Number(budgetMax) : undefined,
      });
      setTurns((prev) => [...prev, { role: 'assistant', text: data.reply, data }]);
    } catch (err) {
      setTurns((prev) => [
        ...prev,
        {
          role: 'assistant',
          text:
            err instanceof Error
              ? err.message
              : 'Unable to reach the food assistant right now. Please browse the menu directly.',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed bottom-[4.5rem] right-4 z-40 md:bottom-5 md:right-5">
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open SmartDine Culinary Assistant"
          className="inline-flex items-center gap-2 rounded-md border border-amber-gold/40 bg-earth px-4 py-3 text-sm font-semibold text-ivory shadow-editorial transition-transform hover:scale-[1.02] hover:bg-earth-dark"
        >
          <Sparkles className="h-4 w-4 text-amber-light" />
          <span>Culinary Guide</span>
        </button>
      ) : (
        <section
          aria-label="SmartDine Culinary Assistant"
          className="flex h-[520px] w-[min(92vw,390px)] flex-col overflow-hidden rounded-xl border border-earth/25 bg-ivory shadow-2xl"
        >
          <header className="flex items-center justify-between bg-earth px-4 py-3 text-ivory">
            <div>
              <h2 className="font-serif text-base font-semibold">SmartDine Culinary Guide</h2>
              <p className="text-[11px] text-ivory/80">
                Grounded in live menu &amp; active offers
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close culinary guide"
              className="rounded p-1 hover:bg-ivory/10"
            >
              <X className="h-4 w-4" />
            </button>
          </header>

          <div className="flex flex-wrap items-center gap-2 border-b border-earth/10 bg-ivory-200/70 px-3 py-2 text-xs">
            <select
              aria-label="Dietary preference"
              value={dietary}
              onChange={(e) => setDietary(e.target.value as 'all' | 'veg' | 'non-veg')}
              className="rounded border border-earth/20 bg-ivory px-2 py-1 text-xs text-ink"
            >
              <option value="all">All Dishes</option>
              <option value="veg">Veg Only</option>
              <option value="non-veg">Non-Veg Only</option>
            </select>
            <input
              type="number"
              min={100}
              step={50}
              placeholder="Max ₹ budget"
              value={budgetMax}
              onChange={(e) => setBudgetMax(e.target.value)}
              aria-label="Maximum dish budget"
              className="w-28 rounded border border-earth/20 bg-ivory px-2 py-1 text-xs text-ink"
            />
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto p-3.5 text-sm">
            {turns.map((turn, idx) => (
              <div
                key={idx}
                className={`flex flex-col ${turn.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[90%] rounded-lg px-3.5 py-2.5 text-sm leading-relaxed ${
                    turn.role === 'user'
                      ? 'bg-earth text-ivory'
                      : 'border border-earth/15 bg-ivory-50 text-ink'
                  }`}
                >
                  {turn.data && (
                    <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-sage-dark">
                      {turn.data.mode === 'gemini' ? 'Gemini AI Assistant' : 'Rule-Based Menu Assistant'}
                    </p>
                  )}
                  <p>{turn.text}</p>

                  {turn.data && turn.data.recommendations.length > 0 && (
                    <div className="mt-2.5 space-y-1.5">
                      {turn.data.recommendations.map((rec) => (
                        <Link
                          key={rec.id}
                          to={`/menu/${rec.slug}`}
                          onClick={() => setOpen(false)}
                          className="flex items-center justify-between rounded border border-earth/15 bg-ivory px-2.5 py-1.5 text-xs hover:border-amber-gold"
                        >
                          <span className="font-semibold text-ink">{rec.name}</span>
                          <span className="font-mono text-earth">
                            {formatCurrency(rec.price)}
                          </span>
                        </Link>
                      ))}
                    </div>
                  )}

                  {turn.data && (
                    <p className="mt-2 flex items-start gap-1 text-[11px] text-ink-subtle">
                      <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-dark" />
                      <span>{turn.data.allergenDisclaimer}</span>
                    </p>
                  )}
                </div>
              </div>
            ))}
            {loading && (
              <div className="text-xs italic text-ink-muted">Checking live menu availability...</div>
            )}
          </div>

          <div className="flex flex-wrap gap-1.5 border-t border-earth/10 bg-ivory-50 px-3 py-2">
            {['Veg dinner under ₹400', 'Spicy chicken starter', 'Today’s offers & desserts'].map(
              (chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => sendMessage(chip)}
                  className="rounded border border-earth/20 bg-ivory px-2 py-1 text-[11px] text-earth hover:bg-ivory-200"
                >
                  {chip}
                </button>
              )
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            className="flex items-center gap-2 border-t border-earth/15 bg-ivory p-2.5"
          >
            <MessageSquare className="h-4 w-4 shrink-0 text-ink-subtle" />
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about dishes, spice, budget..."
              className="flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-ink-subtle"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              aria-label="Send question"
              className="rounded-md bg-earth p-2 text-ivory disabled:opacity-40"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </section>
      )}
    </div>
  );
}
