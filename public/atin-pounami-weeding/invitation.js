"use strict";

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

function localized(english, bengali) {
  return document.documentElement.lang === "bn" ? bengali : english;
}

function updateTitle() {
  document.title = document.body.classList.contains("cover-body")
    ? localized("Atin Weds Pounami · Wedding Invitation", "অতীন ও পৌনমী · বিয়ের নিমন্ত্রণ")
    : localized("Celebrate with Atin & Pounami", "অতীন ও পৌনমীর বিয়ের অনুষ্ঠান");
}

function setUpLanguage() {
  const toggle = document.querySelector(".language-toggle");
  const preference = "atin-pounami-invitation-language";
  const fields = [];
  for (const [attribute, property] of [["data-bn", "textContent"], ["data-bn-label", "aria-label"], ["data-bn-alt", "alt"]]) {
    for (const element of document.querySelectorAll("[" + attribute + "]")) {
      const english = property === "textContent" ? element.textContent : element.getAttribute(property);
      fields.push({ element, property, english, bengali: element.getAttribute(attribute) });
    }
  }

  function apply(language) {
    document.documentElement.lang = language;
    for (const { element, property, english, bengali } of fields) {
      const value = localized(english, bengali);
      if (property === "textContent") element.textContent = value;
      else element.setAttribute(property, value);
    }
    toggle.lang = language === "en" ? "bn" : "en";
    toggle.textContent = localized("বাংলা", "English");
    toggle.setAttribute("aria-label", localized("বাংলায় পড়ুন", "Read in English"));
    updateTitle();
    document.dispatchEvent(new Event("invitationlanguagechange"));
  }

  let initial = "en";
  try { if (localStorage.getItem(preference) === "bn") initial = "bn"; } catch { /* Storage is optional. */ }
  apply(initial);
  toggle.hidden = false;
  toggle.addEventListener("click", () => {
    const next = toggle.lang;
    apply(next);
    try { localStorage.setItem(preference, next); } catch { /* The selection still applies for this visit. */ }
  });
}

function scatterPetals() {
  const field = document.createElement("div");
  field.className = "petal-field";
  field.setAttribute("aria-hidden", "true");
  for (let index = 0; index < 23; index++) {
    const petal = document.createElement("i");
    petal.className = "petal";
    petal.style.setProperty("--x", (index * 4.6 - 3) + "vw");
    petal.style.setProperty("--size", (8 + Math.random() * 10) + "px");
    petal.style.setProperty("--wind", (Math.random() * 14 - 7) + "vw");
    petal.style.setProperty("--duration", (11 + Math.random() * 8) + "s");
    petal.style.setProperty("--delay", (-Math.random() * 20) + "s");
    field.append(petal);
  }
  document.body.append(field);
}

function setUpWelcome() {
  const hearts = document.querySelector(".welcome-hearts");
  // Leave the middle open for the couple’s names.
  for (const x of [5, 12, 19, 26, 33, 67, 74, 81, 88, 95]) {
    const heart = document.createElement("span");
    heart.className = "welcome-heart";
    heart.style.setProperty("--x", x + "%");
    heart.style.setProperty("--size", (14 + Math.random() * 10) + "px");
    heart.style.setProperty("--duration", (9 + Math.random() * 5) + "s");
    heart.style.setProperty("--delay", (-Math.random() * 14) + "s");
    hearts.append(heart);
  }

  const cue = document.querySelector(".scroll-cue");
  function fadeOnScroll() {
    if (window.scrollY <= 4) return;
    cue.inert = true;
    window.removeEventListener("scroll", fadeOnScroll);
  }
  window.addEventListener("scroll", fadeOnScroll, { passive: true });
  fadeOnScroll();
}

function setUpBook() {
  const book = document.querySelector(".book");
  const pages = [...book.querySelectorAll(".event-page")];
  const controls = [...document.querySelectorAll(".book-controls button")];
  document.documentElement.classList.add("enhanced");

  function select(index) {
    book.classList.toggle("show-reception", index === 1);
    pages.forEach((page, position) => {
      const selected = index === position;
      page.inert = !selected;
      page.setAttribute("aria-hidden", String(!selected));
      controls[position].setAttribute("aria-pressed", String(selected));
    });
  }
  const track = book.closest(".book-track");
  const stage = book.parentElement;
  let lastY = window.scrollY;
  let manualY = null;

  function followScroll() {
    const y = window.scrollY;
    if (y === lastY) return;
    const down = y > lastY;
    lastY = y;
    if (manualY !== null && Math.abs(y - manualY) < 70) return;
    manualY = null;
    const travel = track.offsetHeight - stage.offsetHeight;
    const progress = (parseFloat(getComputedStyle(stage).top) - track.getBoundingClientRect().top) / travel;
    // Separate thresholds let a guest rest near the fold without flickering between pages.
    if (down && progress >= .50 && !pages[0].inert) select(1);
    if (!down && progress <= .35 && pages[0].inert) select(0);
  }

  controls.forEach((button, index) => button.addEventListener("click", () => {
    manualY = window.scrollY;
    select(index);
  }));
  window.addEventListener("scroll", followScroll, { passive: true });
  select(0);

  if ("IntersectionObserver" in window && !reducedMotion.matches) {
    const entrance = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        book.classList.add("entering");
        entrance.disconnect();
      }
    }, { threshold: .2 });
    entrance.observe(book);
  }
}

function setUpGalleryGate() {
  const form = document.querySelector("#gallery-gate");
  const album = document.querySelector("#guest-album");
  const input = document.querySelector("#guest-code");
  const status = document.querySelector("#gate-status");
  const button = form.querySelector("button");
  const images = [...album.querySelectorAll("img[data-photo]")];
  const encoder = new TextEncoder();

  async function openPhoto(image, key, small) {
    const id = image.dataset.photo + (small ? "-320" : "");
    const response = await fetch("album/" + id + ".bin");
    if (!response.ok) throw new Error("Photo download failed");
    const bytes = new Uint8Array(await response.arrayBuffer());
    const clear = await crypto.subtle.decrypt({
      name: "AES-GCM", iv: bytes.subarray(0, 12), additionalData: encoder.encode(id)
    }, key, bytes.subarray(12));
    return new Blob([clear], {type: "image/webp"});
  }

  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (button.disabled) return;
    button.disabled = true;
    status.textContent = localized("Opening your photos…", "ছবিগুলি খোলা হচ্ছে…");
    try {
      const material = await crypto.subtle.importKey("raw", encoder.encode(input.value.trim()), "PBKDF2", false, ["deriveKey"]);
      const salt = Uint8Array.from(atob(form.dataset.salt), letter => letter.charCodeAt(0));
      const key = await crypto.subtle.deriveKey(
        {name: "PBKDF2", hash: "SHA-256", salt, iterations: 600000}, material,
        {name: "AES-GCM", length: 256}, false, ["decrypt"]
      );
      const width = innerWidth <= 899 ? 204 : Math.min(innerWidth * 0.156, 295);
      const small = width * devicePixelRatio <= 320;
      // Authenticate the first file before downloading the rest of the album.
      const first = await openPhoto(images[0], key, small);
      const photos = [first, ...await Promise.all(images.slice(1).map(image => openPhoto(image, key, small)))];
      photos.forEach((blob, index) => { images[index].src = URL.createObjectURL(blob); });
      input.value = "";
      status.textContent = "";
      form.hidden = true;
      album.hidden = false;
      setUpGallery();
      album.querySelector("button").focus({preventScroll: true});
    } catch (error) {
      status.textContent = error.name === "OperationError"
        ? localized("Please check your guest passcode.", "অতিথিদের পাসকোডটি মিলিয়ে নিন।")
        : localized("The photos could not load. Please try again.", "ছবিগুলি লোড হয়নি। আবার চেষ্টা করুন।");
    } finally {
      button.disabled = false;
    }
  });
}

function setUpGallery() {
  const strip = document.querySelector(".gallery");
  const photos = [...strip.querySelectorAll(".photo")];
  function select(photo, centre) {
    photos.forEach(item => item.setAttribute("aria-pressed", String(item === photo)));
    if (centre && strip.scrollWidth > strip.clientWidth) {
      const offset = photo.getBoundingClientRect().left - strip.getBoundingClientRect().left;
      strip.scrollTo({
        left: strip.scrollLeft + offset - (strip.clientWidth - photo.offsetWidth) / 2,
        behavior: reducedMotion.matches ? "instant" : "smooth"
      });
    }
  }
  photos.forEach((photo, index) => {
    photo.addEventListener("click", () => select(photo, true));
    photo.addEventListener("keydown", event => {
      if (!["ArrowLeft", "ArrowRight"].includes(event.key)) return;
      event.preventDefault();
      const next = photos[(index + (event.key === "ArrowRight" ? 1 : -1) + photos.length) % photos.length];
      next.focus({ preventScroll: true });
      select(next, true);
    });
  });
  strip.addEventListener("scrollend", () => {
    const middle = strip.getBoundingClientRect().left + strip.clientWidth / 2;
    const distance = photo => Math.abs(photo.getBoundingClientRect().left + photo.getBoundingClientRect().width / 2 - middle);
    select(photos.reduce((closest, photo) => distance(photo) < distance(closest) ? photo : closest), false);
  });
  const initial = photos.find(photo => photo.getAttribute("aria-pressed") === "true");
  if (initial && strip.scrollWidth > strip.clientWidth) {
    strip.scrollLeft = initial.offsetLeft + initial.offsetWidth / 2 - strip.clientWidth / 2;
  }
}

function setUpCountdown() {
  const wedding = Date.parse(document.querySelector(".wedding time").dateTime);
  const numbers = document.querySelectorAll(".clock-labels strong");
  const bengaliDigits = new Intl.NumberFormat("bn-BD-u-nu-beng", { minimumIntegerDigits: 2, useGrouping: false });
  function tick() {
    const seconds = Math.max(0, Math.ceil((wedding - Date.now()) / 1000));
    const values = [Math.floor(seconds / 86400), Math.floor(seconds / 3600) % 24, Math.floor(seconds / 60) % 60, seconds % 60];
    numbers.forEach((number, index) => {
      number.textContent = localized(String(values[index]).padStart(2, "0"), bengaliDigits.format(values[index]));
    });
    if (!seconds) document.querySelector("#clock-date").textContent = localized("Our forever began on 29 January 2027", "আমাদের একসঙ্গে পথচলা শুরু হল ২৯ জানুয়ারি ২০২৭");
    return seconds;
  }
  document.addEventListener("invitationlanguagechange", tick);
  if (tick()) {
    const interval = setInterval(() => { if (!tick()) clearInterval(interval); }, 1000);
  }
}

function setUpBlessings() {
  const wishes = [
    ["May your home always be full of laughter.", "তোমাদের ঘর সবসময় হাসিতে ভরে থাকুক।"],
    ["Two hearts, one beautiful story.", "দুটি মন, এক সুন্দর গল্প।"],
    ["May you find joy in the little things.", "জীবনের ছোট ছোট মুহূর্তে আনন্দ খুঁজে পেয়ো।"],
    ["A lifetime of kindness to you both.", "সারাজীবন একে অপরকে মায়ায় আগলে রেখো।"],
    ["May love greet you every morning.", "প্রতিটি সকাল শুরু হোক ভালোবাসায়।"],
    ["Here’s to a thousand shared sunsets.", "একসঙ্গে দেখো এমন হাজার সূর্যাস্ত।"],
    ["May your friendship deepen with every year.", "প্রতি বছর তোমাদের বন্ধুত্ব আরও গভীর হোক।"],
    ["May you always save each other the last sweet.", "শেষ মিষ্টিটা সবসময় একে অপরের জন্য তুলে রেখো।"],
    ["May every road bring you home to each other.", "দিনের শেষে সব পথ তোমাদের একে অপরের কাছেই ফিরিয়ে আনুক।"],
    ["Wishing you a lifetime of happy tomorrows.", "আগামী প্রতিটি দিন তোমাদের সুখে ভরে উঠুক।"]
  ];
  const wire = document.querySelector(".wish-wire");
  const wrap = document.querySelector(".wire-wrap");
  const canvas = document.querySelector(".beaded-wire");
  const brush = canvas.getContext("2d");
  const button = document.querySelector("#send-wish");
  const status = document.querySelector("#wish-status");
  const section = document.querySelector("#blessings");
  const bird = button.querySelector(".bird");
  let deliverySlots = 0;
  let capacity, pitch, pageWidth;

  // Measure the sag in viewport coordinates so pegs stay on the thread as it slides.
  function wireHeight(x) {
    const t = Math.max(0, Math.min(1, x / pageWidth));
    return 6 + 4 * t * (1 - t) * Math.min(23, pageWidth * .024);
  }

  function drawWire() {
    const offset = wrap.scrollLeft;
    const edge = wireHeight(0);
    const middle = wireHeight(pageWidth / 2);
    if (brush) {
      brush.clearRect(0, 0, pageWidth, canvas.clientHeight);
      brush.strokeStyle = "#a57526";
      brush.lineWidth = 1.25;
      brush.beginPath();
      brush.moveTo(0, edge);
      brush.quadraticCurveTo(pageWidth / 2, 2 * middle - edge, pageWidth, edge);
      brush.stroke();
      const gap = 26;
      for (let bead = Math.floor(offset / gap); bead * gap - offset < pageWidth; bead++) {
        const x = bead * gap - offset + 7;
        const gold = bead % 2 === 0;
        brush.fillStyle = gold ? "#dd942c" : "#eeb4bf";
        brush.beginPath();
        brush.arc(x, wireHeight(x), gold ? 2.6 : 1.9, 0, 2 * Math.PI);
        brush.fill();
      }
    }
    const first = Math.max(0, Math.floor(offset / pitch) - 1);
    const end = Math.min(wire.children.length, first + capacity + 3);
    for (let index = first; index < end; index++) {
      const height = wireHeight((index + .5) * pitch - offset);
      wire.children[index].style.setProperty("--peg-height", height + "px");
    }
  }

  function updateWishStatus() {
    const last = wire.lastElementChild;
    if (last) status.textContent = localized("Blessing delivered. ", "আশীর্বাদ পৌঁছে গেছে। ") + last.textContent;
  }
  document.addEventListener("invitationlanguagechange", () => {
    for (const card of wire.children) card.textContent = localized(...wishes[card.dataset.wish]);
    updateWishStatus();
  });

  function hangWish() {
    const card = document.createElement("li");
    card.dataset.wish = (deliverySlots - 1) % wishes.length;
    card.textContent = localized(...wishes[card.dataset.wish]);
    card.classList.add("delivered");
    wire.append(card);
    drawWire();
    updateWishStatus();
  }

  function sizeWire() {
    wire.style.setProperty("--wire-width", (Math.max(capacity, deliverySlots) * pitch) + "px");
  }
  function measure() {
    const width = wrap.clientWidth;
    const slots = Number(getComputedStyle(wrap).getPropertyValue("--capacity"));
    if (width === pageWidth && slots === capacity) return;
    const previousSlot = pageWidth ? Math.round(wrap.scrollLeft / pitch) : 0;
    pageWidth = width;
    capacity = slots;
    pitch = width / slots;
    const scale = window.devicePixelRatio || 1;
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(canvas.clientHeight * scale);
    brush?.setTransform(scale, 0, 0, scale, 0, 0);
    wire.style.setProperty("--pitch", pitch + "px");
    sizeWire();
    const lastSlot = Math.max(0, deliverySlots - slots);
    wrap.scrollLeft = (button.disabled ? lastSlot : Math.min(previousSlot, lastSlot)) * pitch;
    drawWire();
  }
  measure();
  new ResizeObserver(measure).observe(wrap);
  wrap.addEventListener("scroll", drawWire, { passive: true });

  // Move just the wire. The rest of the invitation stays under the guest's control.
  async function makeRoomForWish() {
    const from = wrap.scrollLeft;
    const destination = () => Math.max(0, deliverySlots - capacity) * pitch;
    if (Math.abs(destination() - from) < 1 || reducedMotion.matches) {
      wrap.scrollLeft = destination();
      return;
    }
    await tween(800, progress => {
      const eased = progress * progress * (3 - 2 * progress);
      wrap.scrollLeft = from + (destination() - from) * eased;
    });
  }

  async function flyToWire() {
    if (reducedMotion.matches) {
      hangWish();
      return;
    }
    const flyer = document.createElement("span");
    flyer.className = "flying-bird";
    flyer.setAttribute("aria-hidden", "true");
    const wings = document.createElement("span");
    wings.textContent = bird.textContent;
    flyer.append(wings);
    section.append(flyer);
    flyer.style.left = "0";
    flyer.style.top = "0";
    bird.style.visibility = "hidden";
    try {
      await tween(3350, progress => {
        const origin = section.getBoundingClientRect();
        const start = bird.getBoundingClientRect();
        const line = wire.getBoundingClientRect();
        const x0 = start.left + start.width / 2 - origin.left;
        const y0 = start.top + start.height / 2 - origin.top;
        const x1 = line.left + (deliverySlots - .5) * pitch - origin.left;
        const pegX = (deliverySlots - .5) * pitch - wrap.scrollLeft;
        const y1 = line.top + wireHeight(pegX) - origin.top;
        const dx = x1 - x0;
        // A cubic glide: lift away from the button, bank, then level out at the peg.
        const t = progress * progress * (3 - 2 * progress);
        const u = 1 - t;
        const arc = dx >= 0 ? 38 : -38;
        const x = u**3*x0 + 3*u*u*t*(x0 + arc) + 3*u*t*t*(x1 - arc) + t**3*x1;
        const y = u**3*y0 + 3*u*u*t*(y0 - 95) + 3*u*t*t*(y1 - 64) + t**3*y1;
        flyer.style.transform = 'translate(' + x + 'px,' + y + 'px) translate(-50%,-80%) scaleX(' + (dx > 0 ? -1 : 1) + ')';
      });
      hangWish();
      const landing = flyer.style.transform;
      await tween(650, progress => {
        flyer.style.opacity = String(1 - progress);
        flyer.style.transform = landing + ' translate(' + (-16 * progress) + 'px,' + (-27 * progress) + 'px)';
      });
    } finally {
      flyer.remove();
      bird.style.visibility = "";
    }
  }

  button.addEventListener("click", async () => {
    if (button.disabled) return;
    button.disabled = true;
    try {
      deliverySlots++;
      sizeWire();
      await makeRoomForWish();
      await flyToWire();
    } finally {
      button.disabled = false;
    }
  });
}

function tween(duration, draw) {
  return new Promise(resolve => {
    const start = performance.now();
    function frame(now) {
      const progress = reducedMotion.matches ? 1 : Math.min(1, Math.max(0, (now - start) / duration));
      draw(progress);
      if (progress === 1) resolve();
      else requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  });
}

function setUpInvitation() {
  const cover = document.querySelector(".cover-scene");
  const content = document.querySelector("#invitation-content");
  const audio = document.querySelector("#wedding-music");
  const toggle = document.querySelector(".music-toggle");
  let pausedByGuest = false;
  audio.volume = .55;

  function showPlaybackState() {
    const playing = !audio.paused && !audio.error;
    const label = playing ? localized("Pause music", "গান থামান") : localized("Play music", "গান চালান");
    toggle.dataset.playing = String(playing);
    toggle.setAttribute("aria-label", label);
    toggle.title = label;
  }

  function playMusic() {
    // The web audio file begins at 0:20 of the original recording.
    if (audio.error) audio.load();
    audio.play().catch(showPlaybackState);
  }

  for (const event of ["play", "pause", "error"]) {
    audio.addEventListener(event, showPlaybackState);
  }
  document.addEventListener("invitationlanguagechange", showPlaybackState);
  showPlaybackState();
  toggle.hidden = false;
  toggle.addEventListener("click", () => {
    pausedByGuest = !audio.paused && !audio.error;
    if (pausedByGuest) audio.pause();
    else playMusic();
  });

  function openInvitation() {
    if (!content.hidden) return;
    cover.hidden = true;
    content.hidden = false;
    document.body.classList.remove("cover-body");
    updateTitle();
    document.querySelector('meta[name="theme-color"]').content = "#f8e1c8";
    setUpBook();
    setUpGalleryGate();
    setUpCountdown();
    setUpBlessings();
    const target = document.getElementById(location.hash.slice(1)) || document.querySelector("#welcome");
    document.querySelector("#welcome").focus({ preventScroll: true });
    if (target.id === "welcome") window.scrollTo(0, 0);
    else target.scrollIntoView();
    setUpWelcome();
  }

  cover.querySelector(".cover-open").addEventListener("click", event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    // Start within the guest's gesture and keep this audio element alive during the reveal.
    if (!pausedByGuest) playMusic();
    history.pushState(null, "", "#welcome");
    openInvitation();
  });

  const entry = performance.getEntriesByType("navigation")[0];
  const reload = entry ? entry.type === "reload" : performance.navigation?.type === 1;
  const sharedLink = new URLSearchParams(location.search).get("open") === "1";
  if (reload && (location.hash || sharedLink)) {
    history.replaceState(null, "", location.pathname);
  } else if (sharedLink || content.contains(document.getElementById(location.hash.slice(1)))) {
    if (sharedLink) history.replaceState(null, "", location.pathname + (location.hash || "#welcome"));
    openInvitation();
  }

  window.addEventListener("popstate", () => {
    if (location.hash) openInvitation();
    else if (!content.hidden) location.reload();
  });
}

function setUpArtwork() {
  document.documentElement.classList.add("artwork-enabled");
  for (const picture of document.querySelectorAll(".artwork")) {
    const image = picture.querySelector("img");
    function showDetail() {
      image.decode().then(
        () => picture.classList.add("art-ready"),
        () => { /* Keep the preview if the detailed image cannot be decoded. */ }
      );
    }
    image.addEventListener("load", showDetail);
    if (image.complete && image.naturalWidth) showDetail();
  }
}

setUpArtwork();
setUpLanguage();
scatterPetals();
setUpInvitation();
