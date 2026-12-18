import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  Bot,
  ChevronRight,
  Footprints,
  MapPin,
  MessageCircle,
  Sparkles,
  X,
  Mic,
  Keyboard,
  History,
  MessagesSquare,
} from "lucide-react";
import { useSpeech, Voice } from "./Voice";
import type { Neighbour } from "../scene/crowd";
import { accept, currentClue } from "../core/passport";
import type { Simulator } from "../core/simulator";
import {
  choiceLabel,
  identity,
  greet,
  nearbyHelp,
  promptFor,
  checkedReply,
  type Line,
} from "../core/npc";
import { level, type Destination } from "../core/mall";
import { infer } from "./inference";

export function Talk({
  sim: s,
  person,
  history,
  close,
  go,
}: {
  sim: Simulator;
  person: Neighbour;
  history: Map<number, Line[]>;
  close: () => void;
  go: (p: Destination) => void;
}) {
  const npc = identity(person);
  const [lines, setLines] = useState<Line[]>(() => [
    ...(history.get(npc.key) ?? []),
    greet(npc, s, history.has(npc.key)),
  ]);
  const [message, write] = useState("");
  const [busy, thinking] = useState(false);
  const [typing, type] = useState(false);
  const [ideas, suggest] = useState(false);
  const speech = useSpeech(s.pos.floor, s.sea, (text) => {
    void send(text, true);
  });
  const voice = !!speech.status;
  const [feedback, report] = useState("");
  const feed = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLInputElement>(null);
  const controller = useRef<AbortController | undefined>(undefined);
  const [expanded, expand] = useState(false);
  useEffect(() => {
    if (feed.current) feed.current.scrollTop = feed.current.scrollHeight;
    if (!busy && !voice && typing) box.current?.focus();
  }, [lines, busy, voice, typing, expanded]);
  const compose = () => {
    speech.close();
    suggest(false);
    type(true);
  };
  const speak = () => {
    if (speech.busy) {
      speech.finish();
      return;
    }
    type(false);
    suggest(false);
    expand(false);
    speech.begin();
  };
  useLayoutEffect(() => {
    const shortcut = (ev: KeyboardEvent) => {
      if (
        ev.defaultPrevented ||
        ev.repeat ||
        ev.isComposing ||
        ev.ctrlKey ||
        ev.metaKey ||
        ev.altKey
      )
        return;
      if (ev.key === "Escape" && (typing || voice || expanded || ideas)) {
        ev.preventDefault();
        if (voice) speech.close();
        else if (typing) type(false);
        else if (ideas) suggest(false);
        else expand(false);
        return;
      }
      if (
        busy ||
        (ev.target as Element).closest(
          "input,textarea,select,[contenteditable]",
        )
      )
        return;
      if (ev.code === "KeyV") {
        ev.preventDefault();
        speak();
      } else if (
        ev.key === "Enter" &&
        !(ev.target as Element).closest("button:focus-visible")
      ) {
        ev.preventDefault();
        if (!speech.busy) compose();
      }
    };
    document.addEventListener("keydown", shortcut);
    return () => document.removeEventListener("keydown", shortcut);
  });
  useEffect(
    () => () => {
      controller.current?.abort();
      controller.current = undefined;
    },
    [],
  );
  const send = async (q = message, fromVoice = false) => {
    q = q.trim().slice(0, 110);
    if (busy || (!fromVoice && voice) || !q || controller.current) return;
    const guide = nearbyHelp(q, s, npc, lines);
    const request = new AbortController();
    controller.current = request;
    const log = [...lines, { from: "me" as const, text: q }];
    write("");
    type(false);
    suggest(false);
    expand(false);
    thinking(true);
    report("");
    setLines(log);
    let answer = "";
    try {
      if (!guide.locked) {
        answer = await infer(
          promptFor(q, npc, s, lines, guide),
          request.signal,
        );
        if (!answer && !request.signal.aborted)
          report("本地模型暂不可用，已用场馆提示回答");
      }
    } catch {
      if (!request.signal.aborted) report("本地模型暂不可用，已用场馆提示回答");
    }
    if (request.signal.aborted) return;
    controller.current = undefined;
    const next = [...log, checkedReply(answer, npc, guide)].slice(-12);
    setLines(next);
    thinking(false);
    history.set(npc.key, next.slice(-6));
    if (!s.book.contacts.includes(npc.key)) {
      s.book.contacts.push(npc.key);
      s.onChange();
    }
  };
  const options = lines.at(-1)?.options;
  return (
    <section
      className={"talk-box subtitle-talk" + (expanded ? " show-history" : "")}
      role="dialog"
      aria-label={"和" + npc.name + "聊天"}
      onClickCapture={(event) => {
        // A mouse click must not consume the next Enter shortcut. Keep
        // keyboard focus for Tab / Enter activation of the same control.
        if (event.detail) (event.target as Element).closest("button")?.blur();
      }}
    >
      <div className="talk-heading">
        <MessageCircle size={16} />
        <strong>{npc.name}</strong>
        <span>{npc.role}</span>
        <small title="本地 AI 角色">
          <Bot size={13} /> AI
        </small>
        {!voice && !busy && !typing && (
          <>
            <button
              className="talk-tool"
              aria-label="对路人说话"
              title="说话 · V"
              onClick={speak}
            >
              <Mic size={16} />
              <kbd>V</kbd>
            </button>
            <button
              className="talk-tool"
              aria-label="打字聊天"
              title="打字 · Enter"
              onClick={compose}
            >
              <Keyboard size={17} />
            </button>
            {!options && (
              <button
                className="talk-tool"
                aria-label="聊天话题"
                aria-expanded={ideas}
                onClick={() => {
                  expand(false);
                  suggest(!ideas);
                }}
                title="聊天话题"
              >
                <MessagesSquare size={16} />
              </button>
            )}
          </>
        )}
        {!voice && lines.length > 1 && (
          <button
            className="talk-tool talk-history"
            title="对话记录"
            aria-label={expanded ? "收起记录" : "对话记录"}
            aria-expanded={expanded}
            onClick={() => {
              suggest(false);
              expand(!expanded);
            }}
          >
            <History size={16} />
          </button>
        )}
        <button
          aria-label="结束聊天"
          title="告别 · Esc"
          className="icon"
          onClick={close}
        >
          <X size={18} />
        </button>
      </div>
      <div className="talk-log" ref={feed} role="log" aria-live="polite">
        {lines.map((l, i) => (
          <div className={"talk-line " + l.from} key={i}>
            <p>{l.text}</p>
            {l.source && (
              <small>
                {l.source === "model"
                  ? "AI 生成"
                  : s.sea
                    ? "展区提示"
                    : "商场提示"}
              </small>
            )}
            {i === lines.length - 1 && l.place && (
              <button
                className="route-chip"
                onClick={() => {
                  if (l.mission) accept(s);
                  go(l.place!);
                }}
              >
                <MapPin size={15} />
                {level(l.place.floor)} · {l.place.name}
                <Footprints size={15} />
                {l.mission ? "接下任务并出发" : "带我过去"}
                <ChevronRight size={14} />
              </button>
            )}
          </div>
        ))}
        {busy && (
          <div className="thinking">
            {npc.name}正在想怎么回答<span> ···</span>
          </div>
        )}
        {feedback && <small>{feedback}</small>}
      </div>
      {voice ? (
        <Voice speech={speech} close={speech.close} keyboard={compose} />
      ) : (
        <>
          {!busy && !typing && (ideas || options) && (
            <div className="talk-quick">
              {(
                options?.map(choiceLabel) ?? [
                  "你在这里做什么呀？",
                  "附近有什么好玩的？",
                  s.sea
                    ? "粉色水母在哪里？"
                    : currentClue(s)
                      ? "给我一条线索"
                      : "听说这里能寻宝？",
                ]
              ).map((t, i) => (
                <button
                  key={t}
                  disabled={voice || busy}
                  onClick={() => void send(options ? "第" + (i + 1) + "个" : t)}
                >
                  {i === 2 && !options && <Sparkles size={14} />}
                  {t}
                </button>
              ))}
            </div>
          )}
          {typing && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void send();
              }}
            >
              <input
                ref={box}
                enterKeyHint="send"
                value={message}
                aria-label="发给路人"
                autoComplete="off"
                placeholder={
                  voice
                    ? "正在听，请说话…"
                    : "和" + npc.name + "聊聊，或打听目的地"
                }
                maxLength={110}
                onChange={(e) => write(e.target.value)}
                disabled={voice}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && e.nativeEvent.isComposing)
                    e.preventDefault();
                }}
              />
              <button
                type="button"
                disabled={busy}
                onClick={speak}
                aria-label="对路人说话"
              >
                <Mic size={17} />
              </button>

              <button
                type="button"
                onClick={() => type(false)}
                aria-label="收起输入"
              >
                <X size={16} />
              </button>
            </form>
          )}
        </>
      )}
    </section>
  );
}
