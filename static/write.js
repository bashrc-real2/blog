(() => {
  const $ = (id) => document.getElementById(id);
  const editor = $("editor");
  const title = $("title");
  const GOAL = 600;
  const FORTNIGHT = 14;
  const NEW_FRONT = 'title = ""\ndate = \ndraft = true\ndescription = ""\n[taxonomies]\ntags = []';

  // --- storage -------------------------------------------------------------

  const read = (key, fallback) => {
    try { return JSON.parse(localStorage.getItem("fs-" + key)) ?? fallback; } catch { return fallback; }
  };
  const write = (key, value) => {
    try {
      localStorage.setItem("fs-" + key, JSON.stringify(value));
      return true;
    } catch { return false; }
  };

  const localDate = (offset = 0) => {
    const d = new Date();
    d.setDate(d.getDate() + offset);
    return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, "0")).join("-");
  };

  const blank = () => ({ title: "", description: "", tags: "", html: "", front: "", file: "", notes: "", started: "" });
  let draft = { ...blank(), ...read("draft", {}) };
  let days = read("days", []);
  let ideas = read("ideas", []);
  let saveTimer;

  function save() {
    clearTimeout(saveTimer);
    Object.assign(draft, {
      title: title.value, description: $("description").value, tags: $("tags").value, html: editor.innerHTML,
    });
    $("save-status").textContent = write("draft", draft)
      ? "Saved in this browser"
      : "Could not save! Use Finish to download a copy";
  }

  // Chrome nests lists and headings inside <p>, or leaves empty ones behind.
  function tidy() {
    const wrapped = editor.querySelectorAll(":scope > p:has(> :is(ul, ol, h2, p, pre, blockquote))");
    if (wrapped.length) {
      const { anchorNode, anchorOffset } = getSelection();
      wrapped.forEach((p) => p.replaceWith(...p.childNodes));
      if (anchorNode?.isConnected) getSelection().collapse(anchorNode, anchorOffset);
    }
    editor.querySelectorAll(":scope > p:empty").forEach((p) => p.remove());
  }

  function changed() {
    tidy();
    draft.started ||= localDate();
    if (!days.includes(localDate())) {
      days = [...days, localDate()].slice(-60);
      write("days", days);
    }
    $("save-status").textContent = "Saving…";
    clearTimeout(saveTimer);
    saveTimer = setTimeout(save, 400);
    refresh();
  }

  // --- Markdown in and out ---------------------------------------------------

  const escapeHtml = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const safeUrl = (url) => /^(https?:|mailto:|[/#.@])/i.test(url);

  function inlineToHtml(text) {
    const held = [];
    const hold = (html) => `\u0000${held.push(html) - 1}\u0000`;
    return escapeHtml(text.replace(/\\</g, "<"))
      .replace(/`([^`]+)`/g, (_, code) => hold(`<code>${code}</code>`))
      .replace(/(!?)\[([^\]]+)\]\(([^)\s]+)\)/g, (all, image, label, url) =>
        image || !safeUrl(url) ? hold(all) : `${hold(`<a href="${url}">`)}${label}</a>`)
      .replace(/\*\*(\S(?:.*?\S)?)\*\*/g, "<strong>$1</strong>")
      .replace(/\*(\S(?:.*?\S)?)\*/g, "<em>$1</em>")
      .replace(/\u0000(\d+)\u0000/g, (_, i) => held[i]);
  }

  function markdownToHtml(markdown) {
    const lines = markdown.replace(/\r/g, "").split("\n");
    const out = [];
    const special = /^(```|#{2,4} |> ?|[-*] |\d+\. )/;
    let i = 0;
    while (i < lines.length) {
      const line = lines[i];
      const heading = line.match(/^(#{2,4}) (.*)/);
      const list = line.match(/^([-*]|\d+\.) /);
      if (!line.trim()) { i++; continue; }
      if (line.startsWith("```")) {
        const code = [];
        while (++i < lines.length && !lines[i].startsWith("```")) code.push(lines[i]);
        i++;
        out.push(`<pre data-lang="${escapeHtml(line.slice(3).trim())}">${escapeHtml(code.join("\n"))}</pre>`);
      } else if (heading) {
        const tag = "h" + heading[1].length;
        out.push(`<${tag}>${inlineToHtml(heading[2])}</${tag}>`);
        i++;
      } else if (line.startsWith(">")) {
        const quote = [];
        while (i < lines.length && lines[i].startsWith(">")) quote.push(lines[i++].replace(/^> ?/, ""));
        out.push(`<blockquote>${inlineToHtml(quote.join("\n")).replace(/\n/g, "<br>")}</blockquote>`);
      } else if (list) {
        const tag = /\d/.test(list[1]) ? "ol" : "ul";
        const marker = tag === "ol" ? /^\d+\. / : /^[-*] /;
        const items = [];
        while (i < lines.length && lines[i].trim()) {
          if (marker.test(lines[i])) items.push(lines[i].replace(marker, ""));
          else if (/^\s/.test(lines[i])) items[items.length - 1] += "\n" + lines[i];
          else break;
          i++;
        }
        out.push(`<${tag}>${items.map((t) => `<li>${inlineToHtml(t)}</li>`).join("")}</${tag}>`);
      } else {
        const text = [lines[i++]];
        while (i < lines.length && lines[i].trim() && !special.test(lines[i])) text.push(lines[i++]);
        out.push(`<p>${inlineToHtml(text.join("\n"))}</p>`);
      }
    }
    return out.join("");
  }

  function inlineToMarkdown(node) {
    if (node.nodeType === Node.TEXT_NODE) {
      return node.data.replace(/\u00a0/g, " ").replace(/<(?=[a-z/!])/gi, "\\<");
    }
    const inner = [...node.childNodes].map(inlineToMarkdown).join("");
    // Markdown markers must hug the text, so spaces move outside them.
    const wrap = (mark) => inner.trim() ? inner.replace(/^(\s*)([\s\S]*?)(\s*)$/, `$1${mark}$2${mark}$3`) : inner;
    switch (node.nodeName) {
      case "BR": return "\n";
      case "B": case "STRONG": return wrap("**");
      case "I": case "EM": return wrap("*");
      case "CODE": return "`" + node.textContent + "`";
      case "A": return `[${inner}](${node.getAttribute("href")})`;
      default: return inner;
    }
  }

  function codeText(node) {
    if (node.nodeName === "BR") return "\n";
    return node.nodeType === Node.TEXT_NODE ? node.data.replace(/\u00a0/g, " ") : [...node.childNodes].map(codeText).join("");
  }

  const LISTS = ["UL", "OL"];

  function listToMarkdown(list, indent = "") {
    let number = 0;
    return [...list.children].map((item) => {
      if (LISTS.includes(item.nodeName)) return listToMarkdown(item, indent + "   ");
      const marker = list.nodeName === "OL" ? `${++number}. ` : "- ";
      const text = [...item.childNodes].filter((n) => !LISTS.includes(n.nodeName)).map(inlineToMarkdown).join("").trim();
      const nested = [...item.children].filter((n) => LISTS.includes(n.nodeName)).map((n) => "\n" + listToMarkdown(n, indent + "   "));
      return indent + marker + text + nested.join("");
    }).join("\n");
  }

  const isBlock = (node) => /^(P|DIV|H[1-6]|BLOCKQUOTE|PRE|UL|OL)$/.test(node.nodeName);

  function blocksToMarkdown(parent) {
    const blocks = [];
    let loose = "";
    const flush = () => { if (loose.trim()) blocks.push(loose.trim()); loose = ""; };
    for (const node of parent.childNodes) {
      if (!isBlock(node)) { loose += inlineToMarkdown(node); continue; }
      flush();
      if (LISTS.includes(node.nodeName)) blocks.push(listToMarkdown(node));
      else if (node.nodeName === "PRE") blocks.push("```" + (node.dataset.lang || "") + "\n" + codeText(node).replace(/\n+$/, "") + "\n```");
      else if (node.nodeName === "BLOCKQUOTE") blocks.push(blocksToMarkdown(node).replace(/^/gm, "> ").replace(/^> $/gm, ">"));
      else if (/^H/.test(node.nodeName)) {
        const text = inlineToMarkdown(node).trim();
        if (text) blocks.push("#".repeat(Math.max(2, +node.nodeName[1])) + " " + text);
      } else blocks.push(blocksToMarkdown(node));
    }
    flush();
    return blocks.filter(Boolean).join("\n\n");
  }

  // --- opening and exporting posts -------------------------------------------

  const getField = (front, key) => {
    const match = front.match(new RegExp(`^${key}\\s*=\\s*("(?:[^"\\\\]|\\\\.)*")`, "m"));
    try { return match ? JSON.parse(match[1]) : ""; } catch { return match[1].slice(1, -1); }
  };

  // Rewrites only known fields so anything else in the front matter survives.
  function setField(front, key, value) {
    const line = new RegExp(`^${key}\\s*=.*$`, "m");
    if (line.test(front)) return front.replace(line, () => `${key} = ${value}`);
    return key === "tags" ? `${front}\n[taxonomies]\ntags = ${value}` : `${key} = ${value}\n${front}`;
  }

  function parsePost(raw, file) {
    const text = raw.replace(/\r/g, "").replace(/^\s+/, "");
    const [, front = "", rest = text] = text.match(/^\+\+\+\n([\s\S]*?)\n\+\+\+\n?([\s\S]*)$/) || [];
    const notes = [];
    const body = rest.replace(/<!--(?! more)[\s\S]*?-->/g, (comment) => { notes.push(comment); return ""; });
    const tags = front.match(/^tags\s*=\s*\[([^\]]*)\]/m);
    return {
      ...blank(), front, file, notes: notes.join("\n\n"),
      title: getField(front, "title"), description: getField(front, "description"),
      tags: tags ? [...tags[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]).join(", ") : "",
      html: markdownToHtml(body),
    };
  }

  function fileName() {
    if (draft.file) return draft.file.split("/").pop();
    const slug = title.value.toLowerCase().replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    return (slug || "untitled") + ".md";
  }

  function buildPost(isDraft) {
    let front = draft.front || NEW_FRONT;
    const tags = $("tags").value.split(",").map((t) => t.trim()).filter(Boolean);
    front = setField(front, "title", JSON.stringify(title.value.trim()));
    if (!/^date\s*=\s*\d/m.test(front)) front = setField(front, "date", localDate());
    front = setField(front, "draft", String(isDraft));
    front = setField(front, "description", JSON.stringify($("description").value.trim()));
    front = setField(front, "tags", JSON.stringify(tags).replace(/","/g, '", "'));
    const parts = [`+++\n${front}\n+++`, blocksToMarkdown(editor)];
    if (isDraft && draft.notes) parts.push(draft.notes);
    return parts.filter(Boolean).join("\n\n") + "\n";
  }

  function download(isDraft) {
    save();
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([buildPost(isDraft)], { type: "text/markdown" }));
    link.download = fileName();
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }

  function open(next) {
    const hasWork = title.value.trim() || editor.textContent.trim();
    if (hasWork && !confirm("This replaces what is on the page now. Continue?\n\n(Cancel, then use Finish to download a copy first.)")) return;
    draft = { ...blank(), ...next };
    show();
    save();
    editor.focus();
  }

  function show() {
    title.value = draft.title;
    $("description").value = draft.description;
    $("tags").value = draft.tags;
    editor.innerHTML = draft.html || "<p><br></p>";
    nudgeIndex = 0;
    refresh();
  }

  // --- nudges ----------------------------------------------------------------

  // Questions only: WRITING.md says no ghostwriting.
  const NUDGES = [
    [1, ["What happened this week that you would tell a friend about?", "What broke, and what did you expect instead?", "What do you believe that most people you work with do not?"]],
    [150, ["What is the most concrete detail you remember?", "What number, trace or error message would show this?", "Who needs to hear this, and what do they think now?"]],
    [GOAL, ["What caused it: an incentive, a tradeoff, or a constraint nobody saw?", "Where might a sharp reader disagree?", "What did it cost, in time, money or milliseconds?", "What changed your mind?"]],
    [1000, ["You have enough for a post. What one question do you want answered?", "Could the second paragraph be the first?", "Which three people should read this first?"]],
    [Infinity, ["This is past 1,000 words. Is part of it the next post?", "Which paragraph would you not miss?"]],
  ];
  let nudgeIndex = 0;

  const promptsFromNotes = () => [...draft.notes.matchAll(/^\s*\d+\.\s+(.+(?:\n(?!\s*\d+\.|\s*Target:|\s*-->).+)*)/gm)]
    .map((m) => m[1].replace(/\s+/g, " ").replace(/\s*-->$/, ""));

  const wordCount = () => (editor.innerText.match(/\S*[\p{L}\p{N}]\S*/gu) || []).length;

  function refresh() {
    const count = wordCount();
    editor.classList.toggle("empty", !editor.textContent && editor.children.length < 2 && !editor.querySelector("li,pre,blockquote,h2"));
    title.style.height = "auto";
    title.style.height = title.scrollHeight + "px";

    const own = promptsFromNotes();
    const pool = own.length && count < GOAL ? own : NUDGES.find(([limit]) => count < limit)[1];
    $("nudge").textContent = pool[nudgeIndex % pool.length];

    $("words").textContent = count.toLocaleString();
    $("fill").style.width = Math.min(100, (count / GOAL) * 100) + "%";
    $("deadline").textContent = deadlineText();

    const recent = Array.from({ length: FORTNIGHT }, (_, i) => localDate(i - FORTNIGHT + 1));
    const active = recent.filter((d) => days.includes(d)).length;
    $("days").replaceChildren(...recent.map((d, i) => {
      const dot = document.createElement("span");
      dot.title = d;
      dot.classList.toggle("on", days.includes(d));
      dot.classList.toggle("today", i === FORTNIGHT - 1);
      return dot;
    }));
    const label = days.includes(localDate())
      ? `You wrote today. ${active} of the last 14 days.`
      : `${active} of the last 14 days. One sentence fills today's dot.`;
    $("days-label").textContent = label;
    $("days").setAttribute("aria-label", label);
  }

  function deadlineText() {
    if (!draft.started) return "";
    const [y, m, d] = draft.started.split("-").map(Number);
    const due = new Date(y, m - 1, d + FORTNIGHT);
    const [ty, tm, td] = localDate().split("-").map(Number);
    const left = Math.round((due - new Date(ty, tm - 1, td)) / 864e5);
    return left >= 0
      ? `· ship by ${due.toLocaleDateString(undefined, { month: "short", day: "numeric" })}`
      : "· past two weeks, ship what you have";
  }

  // --- threads: repo drafts, parked ideas, topic bank --------------------------

  function renderThreads() {
    const row = (text, kind, onOpen, onRemove) => {
      const li = document.createElement("li");
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = text;
      if (kind) {
        const small = document.createElement("small");
        small.textContent = kind;
        button.prepend(small);
      }
      button.addEventListener("click", onOpen);
      li.append(button);
      if (onRemove) {
        const remove = document.createElement("button");
        remove.type = "button";
        remove.className = "remove";
        remove.textContent = "×";
        remove.setAttribute("aria-label", "Remove idea: " + text);
        remove.addEventListener("click", onRemove);
        li.append(remove);
      }
      return li;
    };

    const drafts = [...document.querySelectorAll(".repo-draft")].map((el) => {
      const post = parsePost(el.value, el.dataset.file);
      return row(post.title || el.dataset.file, "Draft in your blog", () => open(post));
    });
    const parked = ideas.map((idea, i) => row(idea, "Your idea", () => open({ title: idea }), () => {
      ideas = ideas.filter((_, j) => j !== i);
      write("ideas", ideas);
      renderThreads();
    }));
    const topics = $("topic-bank").value.split("\n")
      .filter((line) => line.startsWith("- ") && !/, drafted\)$|template:/i.test(line))
      .map((line) => line.slice(2).replace(/^\d{4}-\d\d-\d\d — /, "").replace(/\s*\([^)]*\)$/, ""))
      .map((topic) => row(topic, "", () => open({ title: topic })));
    $("threads").replaceChildren(...drafts, ...parked, ...topics);
  }

  // --- editing ---------------------------------------------------------------

  document.execCommand("defaultParagraphSeparator", false, "p");

  function currentBlock() {
    let node = getSelection().anchorNode;
    if (!node || !editor.contains(node)) return null;
    while (node !== editor && !(node.nodeType === 1 && isBlock(node))) node = node.parentNode;
    return node === editor ? null : node;
  }

  function placeCaret(node, atEnd = false) {
    const range = document.createRange();
    range.selectNodeContents(node);
    range.collapse(!atEnd);
    getSelection().removeAllRanges();
    getSelection().addRange(range);
  }

  function setBlock(tag) {
    const block = currentBlock();
    if (!block || LISTS.includes(block.nodeName)) return;
    const next = document.createElement(block.nodeName === tag.toUpperCase() ? "p" : tag);
    next.append(...block.childNodes);
    if (!next.childNodes.length) next.append(document.createElement("br"));
    block.replaceWith(next);
    placeCaret(next, true);
  }

  function applyShortcut() {
    const { anchorNode: node, anchorOffset: offset } = getSelection();
    const block = currentBlock();
    if (node?.nodeType !== Node.TEXT_NODE || block?.nodeName !== "P" || block.firstChild !== node) return;
    const marker = node.data.slice(0, offset).replace(/\u00a0/g, " ");
    const action = {
      "## ": () => setBlock("h2"), "> ": () => setBlock("blockquote"), "``` ": () => setBlock("pre"),
      "- ": () => document.execCommand("insertUnorderedList"), "1. ": () => document.execCommand("insertOrderedList"),
    }[marker];
    if (!action) return;
    node.deleteData(0, offset);
    if (!block.textContent) block.innerHTML = "<br>";
    placeCaret(block);
    action();
  }

  editor.addEventListener("input", (event) => {
    if (!editor.firstElementChild) {
      const text = editor.textContent;
      editor.innerHTML = "<p><br></p>";
      if (text) editor.firstChild.textContent = text;
      placeCaret(editor.firstChild, true);
    }
    if (event.inputType === "insertText" && event.data === " ") applyShortcut();
    changed();
  });

  editor.addEventListener("keydown", (event) => {
    const inline = (event.ctrlKey || event.metaKey) && { b: "bold", i: "italic" }[event.key.toLowerCase()];
    if (inline) {
      event.preventDefault();
      document.execCommand(inline);
      return;
    }
    const block = currentBlock();
    if (event.key !== "Enter" || event.shiftKey || !/^(PRE|BLOCKQUOTE)$/.test(block?.nodeName)) return;
    event.preventDefault();
    const range = getSelection().getRangeAt(0);
    const tail = range.cloneRange();
    tail.setEndAfter(block.lastChild || block);
    const after = codeText(tail.cloneContents());
    const text = codeText(block);
    // A second Enter on the empty last line leaves the block.
    if (range.collapsed && !after.trim() && text.endsWith("\n")) {
      while (block.lastChild && (block.lastChild.nodeName === "BR" || !block.lastChild.textContent.replace(/\n/g, ""))) block.lastChild.remove();
      const p = document.createElement("p");
      p.innerHTML = "<br>";
      block.after(p);
      placeCaret(p);
      changed();
    } else document.execCommand("insertLineBreak");
  });

  editor.addEventListener("paste", (event) => {
    event.preventDefault();
    const text = event.clipboardData.getData("text/plain").replace(/\r/g, "");
    if (currentBlock()?.nodeName === "PRE" || !text.includes("\n")) document.execCommand("insertText", false, text);
    else document.execCommand("insertHTML", false, markdownToHtml(text));
  });
  editor.addEventListener("drop", (event) => event.preventDefault());

  document.querySelectorAll(".tools button").forEach((button) => {
    button.addEventListener("mousedown", (event) => event.preventDefault());
    button.addEventListener("click", () => {
      if (!currentBlock()) { editor.focus(); placeCaret(editor.lastElementChild, true); }
      if (button.dataset.block) setBlock(button.dataset.block);
      else if (button.dataset.inline) document.execCommand(button.dataset.inline);
      else {
        if (getSelection().isCollapsed) { alert("Select the words to link first."); return; }
        const url = prompt("Link to:", "https://")?.trim();
        if (!url || url === "https://") return;
        document.execCommand("createLink", false, safeUrl(url) ? url : "https://" + url);
      }
      changed();
    });
  });

  title.addEventListener("input", () => { title.value = title.value.replace(/\n/g, " "); changed(); });
  title.addEventListener("keydown", (event) => {
    if (event.key === "Enter") { event.preventDefault(); editor.focus(); }
  });

  // --- buttons ---------------------------------------------------------------

  $("next-nudge").addEventListener("click", () => { nudgeIndex++; refresh(); });
  $("new-post").addEventListener("click", () => open({}));
  $("idea-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const idea = $("idea").value.trim();
    if (!idea) return;
    ideas = [idea, ...ideas];
    write("ideas", ideas);
    $("idea").value = "";
    renderThreads();
  });

  $("finish").addEventListener("click", () => {
    const text = editor.innerText.trim();
    const checks = [
      [wordCount() >= GOAL, "At least 600 words"],
      [/\d/.test(text), "A number, date or measurement"],
      [/\?\s*$/.test(text), "Ends with a question for readers"],
    ];
    $("checks").replaceChildren(...checks.map(([ok, label]) => {
      const li = document.createElement("li");
      li.textContent = label + (ok ? "" : " (not yet)");
      li.classList.toggle("ok", ok);
      return li;
    }));
    $("target").textContent = "content\\posts\\" + fileName();
    $("finish-dialog").showModal();
  });
  $("close-finish").addEventListener("click", () => $("finish-dialog").close());
  $("copy").addEventListener("click", () => {
    // navigator.clipboard needs HTTPS or localhost, and http://myblog is neither.
    const onCopy = (event) => {
      event.preventDefault();
      event.clipboardData.setData("text/plain", buildPost(true));
    };
    document.addEventListener("copy", onCopy, { once: true });
    $("copy").textContent = document.execCommand("copy") ? "Copied" : "Copy failed";
    document.removeEventListener("copy", onCopy);
    setTimeout(() => { $("copy").textContent = "Copy Markdown"; }, 2000);
  });
  $("save-draft").addEventListener("click", () => download(true));
  $("save-ready").addEventListener("click", () => download(false));
  [$("description"), $("tags")].forEach((input) => input.addEventListener("input", save));

  addEventListener("pagehide", () => { if (title.value || editor.textContent) save(); });
  addEventListener("resize", refresh);

  show();
  renderThreads();
  editor.focus();
})();
