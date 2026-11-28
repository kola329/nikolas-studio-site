const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

if ("IntersectionObserver" in window) {
  const reveals = document.querySelectorAll(".reveal");
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add("visible");
      observer.unobserve(entry.target);
    }
  }, { rootMargin: "0px 0px 36px 0px" });
  document.documentElement.classList.add("motion");
  reveals.forEach(element => observer.observe(element));
}

const canvas = document.querySelector("#ribbon");
const ink = canvas.getContext("2d");

if (ink) {
  const TAU = Math.PI * 2;
  function makeRibbon(steps, layers, ratio) {
    const points = Array.from({ length: steps + 1 }, (_, index) => {
      const u = index / steps * TAU;
      const radius = 1.38 + .63 * Math.cos(3 * u);
      const cos = Math.cos(2 * u);
      const sin = Math.sin(2 * u);
      return { u, cos, sin, x: radius * cos, y: radius * sin, z: .73 * Math.sin(3 * u) };
    });
    return { steps, layers, ratio, points };
  }
  const desktopRibbon = makeRibbon(120, 24, 1.7);
  const mobileRibbon = makeRibbon(72, 14, 1.25);
  const stars = Array.from({ length: 49 }, (_, index) => ({
    x: ((index * 97 + 43) % 541) / 541,
    y: ((index * 191 + 7) % 577) / 577,
    alpha: .12 + (index % 6) * .056
  }));
  const offset = { x: 0, y: 0 };
  const target = { x: 0, y: 0 };
  let box;
  let ribbon;
  let frame = 0;
  let inView = true;
  let lastPaint = 0;
  let elapsed = 0;

  function sizeArt() {
    const bounds = canvas.getBoundingClientRect();
    const mobile = bounds.width <= 620;
    const nextRibbon = mobile ? mobileRibbon : desktopRibbon;
    const ratio = Math.min(nextRibbon.ratio, window.devicePixelRatio || 1);
    if (box?.width === bounds.width && box.height === bounds.height && box.ratio === ratio) return;
    box = { width: bounds.width, height: bounds.height, ratio, mobile };
    ribbon = nextRibbon;
    canvas.width = Math.round(box.width * ratio);
    canvas.height = Math.round(box.height * ratio);
    ink.setTransform(ratio, 0, 0, ratio, 0, 0);
    paint();
    schedule();
  }

  function paint() {
    if (!box?.width || !box.height) return;
    const { width, height, mobile } = box;
    const { steps, layers, points } = ribbon;
    const time = reducedMotion.matches ? 0 : elapsed * .00051;
    offset.x += (target.x - offset.x) * .075;
    offset.y += (target.y - offset.y) * .075;
    const tilt = .46 + Math.sin(time * .83) * .17 + offset.y * .18;
    const swivel = -.35 + Math.sin(time * .67) * .26 + offset.x * .20;
    const roll = -.33 + Math.sin(time * .69) * .09;
    const scale = mobile ? Math.min(width * .235, height * .33) : Math.min(width * .135, height * .267);
    const centerX = width * (mobile ? .59 : .746);
    const centerY = height * (mobile ? .44 : .495);
    const cosT = Math.cos(tilt);
    const sinT = Math.sin(tilt);
    const cosS = Math.cos(swivel);
    const sinS = Math.sin(swivel);
    const cosR = Math.cos(roll);
    const sinR = Math.sin(roll);

    function project(x, y, z) {
      const yTilt = y * cosT - z * sinT;
      const zTilt = y * sinT + z * cosT;
      const xTurn = x * cosS + zTilt * sinS;
      const zTurn = zTilt * cosS - x * sinS;
      const zoom = 6.9 / (6.9 - zTurn);
      return {
        x: centerX + (xTurn * cosR - yTilt * sinR) * scale * zoom,
        y: centerY + (yTilt * cosR + xTurn * sinR) * scale * zoom * .84,
        z: zTurn
      };
    }

    ink.clearRect(0, 0, width, height);
    for (const star of stars) {
      const x = width * (.39 + .6 * star.x);
      const y = height * (.11 + .72 * star.y);
      ink.fillStyle = "rgba(193,174,156," + star.alpha * .65 + ")";
      ink.fillRect(x, y, 1.3, 1.3);
    }

    const bands = points.map(point => {
      const { x, y, z, u, cos, sin } = point;
      const angle = 3.5 * u + .23 * Math.sin(time + u * 2);
      const span = .48 + .14 * Math.cos(3 * u - time * 1.2);
      return Array.from({ length: layers }, (_, index) => {
        const v = index / (layers - 1) * 2 - 1;
        const radial = v * span * Math.cos(angle);
        const lift = v * span * Math.sin(angle) + (1 - v * v) * .11;
        return project(x + radial * cos, y + radial * sin, z + lift);
      });
    });

    const chunks = [];
    const chunkLength = 6;
    for (let start = 0; start < steps; start += chunkLength) {
      const end = start + chunkLength;
      const mid = (start + end) / 2;
      chunks.push({ start, end, mid, depth: bands[mid][layers >> 1].z });
    }
    chunks.sort((a, b) => a.depth - b.depth);

    ink.lineCap = "round";
    ink.lineJoin = "round";
    for (const { start, end, mid, depth } of chunks) {
      const u = points[mid].u;
      const color = .5 + .5 * Math.sin(2 * u + time * .7);
      const facing = Math.max(.39, .80 + depth * .17);
      for (let layer = 0; layer < layers; layer += 1) {
        const v = layer / (layers - 1);
        const edge = Math.max(0, Math.cos((v - .56) * Math.PI));
        const shimmer = .5 + .5 * Math.sin(v * 18 + u * 3 - time * 3);
        const light = Math.min(70, (28 + 29 * edge + 12 * shimmer + 9 * (layer % 3 === 0)) * facing);
        const hue = 23 + color * 13;
        const saturation = 11 + color * 21;
        ink.strokeStyle = "hsl(" + hue + " " + saturation + "% " + light + "% / .84)";
        ink.lineWidth = mobile ? 1.25 : 1.55;
        ink.beginPath();
        ink.moveTo(bands[start][layer].x, bands[start][layer].y);
        for (let i = start + 1; i <= end; i += 1) {
          ink.lineTo(bands[i][layer].x, bands[i][layer].y);
        }
        ink.stroke();
      }
    }
  }

  function tick(now) {
    frame = 0;
    if (!lastPaint) lastPaint = now;
    const delta = now - lastPaint;
    if (delta >= 32) {
      elapsed += Math.min(delta, 64);
      paint();
      lastPaint = now;
    }
    schedule();
  }

  function schedule() {
    const shouldRun = inView && !document.hidden && !reducedMotion.matches;
    if (shouldRun && !frame) frame = requestAnimationFrame(tick);
    if (!shouldRun && frame) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
    if (!shouldRun) lastPaint = 0;
  }

  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      schedule();
    }).observe(canvas);
  }
  if ("ResizeObserver" in window) new ResizeObserver(sizeArt).observe(canvas);
  else window.addEventListener("resize", sizeArt);
  sizeArt();
  document.addEventListener("visibilitychange", schedule);
  reducedMotion.addEventListener("change", () => {
    offset.x = offset.y = target.x = target.y = 0;
    paint();
    schedule();
  });
  const hero = canvas.closest(".hero");
  hero.addEventListener("pointermove", event => {
    if (event.pointerType !== "mouse" || reducedMotion.matches) return;
    const bounds = hero.getBoundingClientRect();
    target.x = (event.clientX - bounds.left) / bounds.width - .5;
    target.y = (event.clientY - bounds.top) / bounds.height - .5;
  });
  hero.addEventListener("pointerleave", () => {
    target.x = target.y = 0;
  });
}

const chatLog = document.querySelector("#chat-log");
const chatChoices = document.querySelector("#chat-choices");
const reset = document.querySelector("#reset-chat");
const telegram = document.querySelector(".top-contact").href;
const greeting = chatLog.textContent.trim();
const routes = {
  site: { label: "Нужен сайт", prompt: "Что посетитель должен сделать на сайте?", options: ["Оставить заявку", "Посмотреть работы", "Познакомиться с услугами"] },
  bot: { label: "Нужен бот", prompt: "Какую задачу бот должен взять на себя?", options: ["Принимать заявки", "Записывать клиентов", "Отвечать на вопросы"] },
  automation: { label: "Автоматизация", prompt: "Что сейчас приходится делать вручную?", options: ["Переносить заявки в таблицу", "Отправлять уведомления", "Собирать отчёты"] }
};
let responseTimeout;
let choicesTimeout;

function message(text, user = false) {
  const bubble = document.createElement("p");
  bubble.className = user ? "bubble user" : "bubble";
  bubble.textContent = text;
  chatLog.append(bubble);
  chatLog.scrollTop = chatLog.scrollHeight;
}

function renderChoices(options, moveFocus) {
  const controls = options.map(({ label, action, url }) => {
    const element = document.createElement(url ? "a" : "button");
    element.textContent = label;
    if (url) {
      element.href = url;
      element.target = "_blank";
      element.rel = "noopener noreferrer";
    } else {
      element.type = "button";
      element.addEventListener("click", action);
    }
    return element;
  });
  chatChoices.replaceChildren(...controls);
  if (moveFocus) controls[0]?.focus({ preventScroll: true });
}

function respond(label, reply, options) {
  message(label, true);
  for (const control of chatChoices.querySelectorAll("button")) control.disabled = true;
  message("Бот печатает…");
  const typing = chatLog.lastElementChild;
  responseTimeout = setTimeout(() => {
    typing.remove();
    message(reply);
    choicesTimeout = setTimeout(() => {
      const active = document.activeElement;
      renderChoices(options, active === document.body || chatChoices.contains(active));
    }, 30);
  }, reducedMotion.matches ? 0 : 480);
}

function startChat(moveFocus = false) {
  clearTimeout(responseTimeout);
  clearTimeout(choicesTimeout);
  chatLog.replaceChildren();
  message(greeting);
  renderChoices(Object.values(routes).map(({ label, prompt, options }) => ({
    label,
    action: () => respond(label, prompt, options.map(detail => ({
      label: detail,
      action: () => respond(detail, "В реальном боте этот ответ попадёт в заявку. Хочешь обсудить свой проект с Николасом?", [
        { label: "Написать Николасу", url: telegram },
        { label: "Выбрать другую задачу", action: () => startChat(true) }
      ])
    })))
  })), moveFocus);
}

reset.addEventListener("click", () => startChat(true));
startChat();
