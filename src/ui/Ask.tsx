import Interpreter from "./Interpreter";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { Mic, MoveUpRight, X } from "lucide-react";
import { level } from "../core/mall";
import { needsTravelChoice, type Turn } from "../core/dialogue";
import { policyNames } from "../core/route";
import type { Simulator } from "../core/simulator";
import { useSpeech, Voice } from "./Voice";
import { chooseRide, uncertainRide } from "../speech/lexicon";
interface Props {
  sim: Simulator;
  ask: (q: string, last?: Turn) => Turn;

  blocked: boolean;
  quiet: boolean;
  typing: boolean;
  focus: (b: boolean) => void;
}

export default function Ask({
  sim,
  ask,
  blocked,
  quiet,
  typing,
  focus,
}: Props) {
  const [interpreting, interpret] = useState(false);
  const [draft, write] = useState("");
  const [last, reply] = useState<Turn>();
  const [visible, reveal] = useState(false);
  const [heard, setHeard] = useState("");
  const ride = useRef("");
  const area = useRef<HTMLDivElement>(null),
    input = useRef<HTMLInputElement>(null);
  const speech = useSpeech(sim.pos.floor, sim.sea, (text) => send(text, true));
  const options = visible ? last?.options : undefined;
  const close = () => {
    speech.close();
    ride.current = "";
    reveal(false);
    input.current?.blur();
    focus(false);
  };
  function text() {
    speech.close();
    if (!options) reveal(false);
    focus(true);
    input.current?.focus();
  }
  function dictate() {
    if (speech.busy) {
      speech.finish();
      return;
    }
    focus(true);
    reveal(false);
    speech.begin();
  }
  useLayoutEffect(() => {
    if (typing && !speech.status && !blocked) input.current?.focus();
  }, [typing, speech.status, blocked]);
  useEffect(() => {
    // Hide an earlier answer immediately. An explicit new request can still
    // show its own reply while hints are suppressed.
    if (quiet) reveal(false);
  }, [quiet]);
  useEffect(() => {
    if (blocked) {
      interpret(false);
      close();
    }
  }, [blocked]);
  useEffect(() => {
    if (!sim.memory.length) {
      reply(undefined);
      reveal(false);
    }
  }, [sim.memory]);
  useEffect(() => {
    if (!visible || !last || options?.length || typing) return;
    const t = window.setTimeout(
      () => reveal(false),
      last.action === "go" ? 2600 : 6200,
    );
    return () => clearTimeout(t);
  }, [visible, last, options, typing]);
  useLayoutEffect(() => {
    const check = (e: Event) => {
      if ((typing || visible) && !area.current?.contains(e.target as Node))
        close();
    };
    const hotkey = (e: globalThis.KeyboardEvent) => {
      if (
        blocked ||
        e.defaultPrevented ||
        e.isComposing ||
        e.ctrlKey ||
        e.altKey ||
        e.metaKey ||
        e.repeat
      )
        return;
      if (interpreting) {
        if (e.code === "KeyL" || e.key === "Escape") {
          e.preventDefault();
          interpret(false);
        }
        return;
      }
      if (e.key === "Escape" && (typing || visible)) {
        e.preventDefault();
        close();
        return;
      }
      if (
        (e.target as Element).closest("input,textarea,select,[contenteditable]")
      )
        return;
      if (e.code === "KeyL") {
        e.preventDefault();
        close();
        interpret(true);
        return;
      }
      if (e.key === "Enter" || e.key === "/") {
        if (
          e.key === "Enter" &&
          (e.target as Element).closest("button:focus-visible")
        )
          return;
        e.preventDefault();
        if (!speech.busy) text();
      } else if (e.code === "KeyV") {
        e.preventDefault();
        dictate();
      }
    };
    document.addEventListener("pointerdown", check);
    document.addEventListener("keydown", hotkey);
    return () => {
      document.removeEventListener("pointerdown", check);
      document.removeEventListener("keydown", hotkey);
    };
  });
  function send(raw: string, fromVoice = false) {
    let q = raw.trim();
    if (!q || blocked || (!fromVoice && speech.busy)) return;
    if (/^(请)?(打开|开启|开始|进入)?(实时|中英|双向)?翻译(模式)?[。！]?$/u.test(q)) {
      close();
      interpret(true);
      return;
    }
    setHeard(fromVoice ? q : "");
    const pending = ride.current;
    ride.current = "";
    const choice =
      /^(?:我要|我想|只)?(?:坐|乘|用|走)?(直梯|电梯|扶梯)[。！]?$/.exec(q);
    if (pending && choice) {
      q = chooseRide(
        pending,
        choice[1] === "扶梯" ? policyNames.escalator : policyNames.lift,
      );
    } else if (fromVoice && (needsTravelChoice(q) || uncertainRide(q))) {
      ride.current = q;
      reply({
        say: sim.sea
          ? "这里仅有直梯。请按 V 说“直梯”。"
          : "想坐哪一种？请按 V 说“直梯”或“扶梯”。",
      });
      reveal(true);
      focus(false);
      return;
    }
    const t = ask(q, last);
    write("");
    reply(t);
    reveal(true);
    if (!fromVoice && t.options?.length) {
      focus(true);
      input.current?.focus();
    } else {
      input.current?.blur();
      focus(false);
    }
  }
  const key = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.nativeEvent.isComposing) return;
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      close();
    } else if (e.key === "Enter") {
      e.preventDefault();
      send(draft);
    }
  };
  if (blocked) return null;
  if (interpreting) return <Interpreter exit={() => interpret(false)} />;
  return (
    <div ref={area} className="lens-ask">
      {!typing && (
        <button
          className="mic-dock"
          onClick={dictate}
          aria-label="中文语音输入"
          title="语音问路 · V　打字 · Enter　中英翻译 · L"
        >
          <Mic size={22} />
        </button>
      )}
      {speech.status ? (
        <Voice speech={speech} close={close} keyboard={text} />
      ) : (
        <>
          {visible && last && (
            <div className={"assistant-caption" + (typing ? " editing" : "")}>
              {!typing && (
                <button
                  className="caption-close"
                  onClick={close}
                  aria-label="收起助手"
                >
                  <X size={15} />
                </button>
              )}
              {heard && <small>{heard}</small>}
              <p aria-live="polite">{last.say}</p>
              {!!options?.length && (
                <div className="options">
                  {options.map((p, i) => (
                    <button
                      key={p.id}
                      onClick={() => send("第" + (i + 1) + "个")}
                    >
                      <em>{i + 1}</em>
                      <span>{p.name}</span>
                      {level(p.floor)}
                      <MoveUpRight size={14} />
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
          {typing && (
            <div className="ask-box">
              <button
                onClick={dictate}
                aria-label="中文语音输入"
                title="中文语音输入"
              >
                <Mic size={19} />
              </button>
              <input
                ref={input}
                value={draft}
                autoComplete="off"
                maxLength={120}
                aria-label="用自然语言导航"
                placeholder={
                  sim.sea
                    ? "想去看什么？比如“带我去看海龟”"
                    : "想去哪里？比如“去二楼书店”"
                }
                onKeyDown={key}
                enterKeyHint="send"
                onChange={(e) => write(e.target.value)}
              />
              <button onClick={close} aria-label="收起输入">
                <X size={17} />
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
