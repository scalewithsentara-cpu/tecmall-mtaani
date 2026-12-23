import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search } from 'lucide-react';

/** Real questions about gadgets, in English and Kiswahili. */
const EXAMPLES = [
  'Battery at 76%, is it okay?',
  'Simu haichaji vizuri',
  'Is this used phone worth it?',
  'Laptop is very slow',
  'What does "Service" mean?',
  'Mbona simu inapata joto?',
];

function prefersStill(): boolean {
  return typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Types out the examples one after another, as a hint of what to ask. */
function useTypedExample(paused: boolean): string {
  const [text, setText] = useState(EXAMPLES[0]);

  useEffect(() => {
    if (paused || prefersStill()) return;
    let line = 0;
    let chars = 0;
    let deleting = false;
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      const full = EXAMPLES[line];
      if (!deleting) {
        chars++;
        setText(full.slice(0, chars));
        if (chars === full.length) {
          deleting = true;
          timer = setTimeout(tick, 1700);
          return;
        }
      } else {
        chars--;
        setText(full.slice(0, chars));
        if (chars === 0) {
          deleting = false;
          line = (line + 1) % EXAMPLES.length;
        }
      }
      timer = setTimeout(tick, deleting ? 28 : 65);
    };
    timer = setTimeout(tick, 400);
    return () => clearTimeout(timer);
  }, [paused]);

  return text;
}

/** Homepage question box: whatever is typed carries over to the question page. */
export function AskBox() {
  const navigate = useNavigate();
  const [value, setValue] = useState('');
  const [focused, setFocused] = useState(false);
  const example = useTypedExample(focused || value !== '');

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const problem = value.trim();
    navigate('/diagnostics', problem ? { state: { prefill: { problem } } } : undefined);
  }

  return (
    <form onSubmit={onSubmit} className="relative mt-6 flex items-center gap-2 rounded-2xl bg-white p-2 pl-4 text-ink shadow-[0_2px_0_rgb(0_0_0/0.15)]">
      <Search className="h-5 w-5 shrink-0 text-brand-blue" aria-hidden="true" />
      <div className="relative min-w-0 flex-1">
        <label htmlFor="ask-problem" className="sr-only">
          Ask a question about your gadget
        </label>
        <input
          id="ask-problem"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          autoComplete="off"
          enterKeyHint="go"
          maxLength={300}
          className="w-full bg-transparent py-2 text-base placeholder:text-transparent focus:outline-none"
          placeholder="Ask a question about your gadget"
        />
        {!value && !focused && (
          <span className="pointer-events-none absolute inset-0 flex items-center overflow-hidden whitespace-nowrap text-ink-muted" aria-hidden="true">
            {example}
            <span className="caret" />
          </span>
        )}
      </div>
      <button type="submit" className="btn-primary shrink-0 px-4 py-2.5">
        Ask
      </button>
    </form>
  );
}
