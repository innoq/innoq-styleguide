(() => {
  // components/05-atoms/media/audio-player/audio-player.js
  var AudioPlayer = class extends HTMLElement {
    connectedCallback() {
      const fragment = this.template;
      this._addedNodes = [...fragment.childNodes];
      this.appendChild(fragment);
      this.rate = this.slider.value;
      this.addEventListener("change", this.onTune);
      this.addEventListener("click", this.onSeek);
    }
    disconnectedCallback() {
      this.removeEventListener("change", this.onTune);
      this.removeEventListener("click", this.onSeek);
      this._addedNodes?.forEach((node) => node.remove());
      this._addedNodes = null;
    }
    onTune(ev) {
      const { slider } = this;
      if (ev.target === slider) {
        this.rate = slider.value;
      }
    }
    onSeek(ev) {
      const btn = ev.target;
      if (!btn.matches("button[name]")) {
        return;
      }
      let value = parseInt(btn.value, 10);
      if (btn.name === "rewind") {
        value = value * -1;
      }
      this._player.currentTime += value;
    }
    get slider() {
      return this.querySelector("input[type=range]");
    }
    set rate(value) {
      this._player.playbackRate = value;
      this._rate.textContent = value;
    }
    get _rate() {
      return this.querySelector("var");
    }
    get _player() {
      return this.querySelector("audio");
    }
    get template() {
      return this.querySelector("template").content.cloneNode(true);
    }
  };

  // components/05-atoms/togglers/check-to-toggle/check-to-toggle.js
  var CheckToToggle = class extends HTMLElement {
    connectedCallback() {
      this.checkbox.onclick = this.toggle.bind(this);
    }
    disconnectedCallback() {
      if (this.checkbox) this.checkbox.onclick = null;
    }
    get checkbox() {
      return this.querySelector('input[type="checkbox"]');
    }
    get target() {
      const selector = this.getAttribute("target");
      return document.querySelector(selector);
    }
    toggle() {
      this.target.classList.toggle("is-hidden");
    }
  };

  // components/05-atoms/togglers/multi-toggler/multi-toggler.js
  var MultiToggler = class extends HTMLElement {
    connectedCallback() {
      const targetSelector = this.getAttribute("data-target");
      const hasNextElementSiblingTarget = this.hasAttribute("data-target-next");
      this.toggleClass = this.getAttribute("data-toggle-class");
      const initClass = this.getAttribute("data-init-class");
      const toggleOnInit = this.hasAttribute("data-toggle-on-init");
      this.toggleSelfClass = this.getAttribute("data-toggle-self-class");
      const initSelfClass = this.getAttribute("data-init-self-class");
      this.targetElements = [];
      if (targetSelector) {
        this.targetElements.push(Array.from(document.querySelectorAll(targetSelector)));
      }
      if (hasNextElementSiblingTarget) {
        this.targetElements.push(this.nextElementSibling);
      }
      if (toggleOnInit) {
        this.toggle();
      }
      if (initClass) {
        this.toggleTargets(initClass);
      }
      if (initSelfClass) {
        this.classList.add(initSelfClass);
      }
      this.onclick = this.toggle.bind(this);
    }
    disconnectedCallback() {
      this.onclick = null;
      const initSelfClass = this.getAttribute("data-init-self-class");
      if (initSelfClass) this.classList.remove(initSelfClass);
    }
    toggle() {
      this.toggleTargets(this.toggleClass);
    }
    toggleTargets(className) {
      if (this.targetElements[0]) {
        this.targetElements.forEach((target) => target.classList.toggle(className));
        this.toggleSelf();
      }
    }
    toggleSelf() {
      if (this.toggleSelfClass) {
        this.classList.toggle(this.toggleSelfClass);
      }
    }
  };

  // components/04-molecules/wall-of-consent/wall-of-consent.js
  var WallOfConsent = class extends HTMLElement {
    connectedCallback() {
      this.content = document.createElement("div");
      if (localStorage.getItem(this.localStorageName) === "1") {
        this.revealContent();
      }
      this._onToggle = this.onToggle.bind(this);
      this.checkbox.addEventListener("change", this._onToggle);
      this.toggleContent = this.toggleContent.bind(this);
      document.body.addEventListener(this.eventName, this.toggleContent);
    }
    disconnectedCallback() {
      this.checkbox?.removeEventListener("change", this._onToggle);
      document.body.removeEventListener(this.eventName, this.toggleContent);
      this.content?.remove();
      this.classList.remove("revealed");
      this.toggleInitialElements(false);
    }
    onToggle(event) {
      if (event.target.checked) {
        localStorage.setItem(this.localStorageName, "1");
      } else {
        localStorage.removeItem(this.localStorageName);
      }
      const ev = new Event(this.eventName);
      document.body.dispatchEvent(ev);
    }
    toggleContent() {
      if (localStorage.getItem(this.localStorageName) === "1") {
        this.revealContent();
      } else {
        this.removeContent();
      }
    }
    revealContent() {
      const template = this.querySelector("template");
      const templateContent = template.content;
      this.content.replaceChildren(templateContent.cloneNode(true));
      this.prepend(this.content);
      this.toggleInitialElements(true);
      this.checkbox.checked = true;
      this.classList.add("revealed");
    }
    removeContent() {
      this.content.innerHTML = "";
      this.toggleInitialElements(false);
      this.checkbox.checked = false;
      this.classList.remove("revealed");
    }
    toggleInitialElements(hidden) {
      this.querySelectorAll("[data-hide-if-consent]").forEach((node) => {
        node.hidden = hidden;
      });
    }
    get checkbox() {
      return this.querySelector("input[type=checkbox]");
    }
    get eventName() {
      return `embeds-consent-from-${this.getAttribute("type")}`;
    }
    get localStorageName() {
      return `consent-to-embeds-from-${this.getAttribute("type")}`;
    }
  };

  // components/03-organisms/navbar/submenu.js
  var Submenu = class extends HTMLElement {
    connectedCallback() {
      let summary = this.querySelector("summary");
      let ul = this.querySelector("ul");
      if (!summary || !ul) {
        if (this.button) this._attachListeners();
        return;
      }
      this.innerHTML = `<button type="button" aria-expanded="false">${summary.innerHTML}</button><div>${ul.outerHTML}</div>`;
      this._attachListeners();
      this.toggle(false);
    }
    disconnectedCallback() {
      this.button?.removeEventListener("click", this._clickHandler);
      this.navigation?.removeEventListener("submenu-toggle", this._submenuToggleHandler);
      this._clickHandler = null;
      this._submenuToggleHandler = null;
    }
    _attachListeners() {
      this._clickHandler = () => this.toggle();
      this.button.addEventListener("click", this._clickHandler);
      this._submenuToggleHandler = (ev) => {
        if (ev.detail && ev.detail.expanded && ev.target !== this.button) {
          if (this.button.getAttribute("aria-expanded") === "true") {
            this.toggle(false);
          }
        }
      };
      this.navigation.addEventListener("submenu-toggle", this._submenuToggleHandler);
    }
    toggle(expanded = !(this.button.getAttribute("aria-expanded") === "true")) {
      let button = this.button;
      button.setAttribute("aria-expanded", expanded);
      button.dispatchEvent(new CustomEvent("submenu-toggle", { detail: { expanded }, bubbles: true }));
    }
    get navigation() {
      return this.closest("ul");
    }
    get button() {
      return this.querySelector("button");
    }
    get div() {
      return this.querySelector("div");
    }
    get ul() {
      return this.querySelector("ul");
    }
  };

  // components/03-organisms/navbar/menu-toggle.js
  var MenuToggle = class extends HTMLElement {
    connectedCallback() {
      if (!this.button) {
        return;
      }
      this.hidden = false;
      this.button.type = "button";
      this.button.onclick = () => this.toggle();
      this.toggle(false);
    }
    disconnectedCallback() {
      if (this.button) this.button.onclick = null;
      this.hidden = true;
    }
    toggle(expanded = !(this.button.getAttribute("aria-expanded") === "true")) {
      let button = this.button;
      button.setAttribute("aria-expanded", expanded);
      this.navbar.setAttribute("data-expanded", expanded);
    }
    get button() {
      return this.querySelector("button");
    }
    get navbar() {
      return this.closest("nav");
    }
  };

  // components/04-molecules/slider/touch-detection.js
  var TouchDetection = class extends HTMLElement {
    connectedCallback() {
      if (document.body.classList.contains("instructions--touch-active")) return;
      this._touchHandler = () => {
        document.body.classList.add("instructions--touch-active");
        window.removeEventListener("touchstart", this._touchHandler, false);
      };
      window.addEventListener("touchstart", this._touchHandler, false);
    }
    disconnectedCallback() {
      window.removeEventListener("touchstart", this._touchHandler, false);
    }
  };

  // components/04-molecules/filter/filter.js
  var AutoSubmitForm = class extends HTMLElement {
    connectedCallback() {
      const form = this.querySelector("form");
      if (!form) return;
      form.onchange = () => form.submit();
      this.classList.add("enhanced");
    }
    disconnectedCallback() {
      const form = this.querySelector("form");
      if (form) form.onchange = null;
      this.classList.remove("enhanced");
    }
  };

  // components/04-molecules/carousel/carousel.js
  var REDUCED_MOTION = "(prefers-reduced-motion: reduce)";
  var SCROLL_TOLERANCE = 2;
  var DEFAULT_LABELS = {
    previous: "Zur\xFCck",
    next: "Weiter",
    slide: "Folie",
    position: "{current} von {total}"
  };
  var Carousel = class extends HTMLElement {
    connectedCallback() {
      this.track = this.querySelector("[data-carousel-track]");
      if (!this.track) return;
      this.slides = [...this.track.children];
      if (this.slides.length < 2) return;
      this.motionQuery = window.matchMedia(REDUCED_MOTION);
      this.describeSlides();
      this.createControls();
      this.handleScroll = () => this.scheduleUpdate();
      this.track.addEventListener("scroll", this.handleScroll, { passive: true });
      this.resizeObserver = new ResizeObserver(() => this.scheduleUpdate());
      this.resizeObserver.observe(this.track);
      this.update();
    }
    disconnectedCallback() {
      this.track?.removeEventListener("scroll", this.handleScroll);
      this.resizeObserver?.disconnect();
      this.resizeObserver = null;
      cancelAnimationFrame(this.frame);
      this.controls?.remove();
      this.status?.remove();
      this.controls = null;
      this.status = null;
      this.classList.remove("carousel--enhanced", "carousel--static");
    }
    label(key) {
      const attribute = `label${key[0].toUpperCase()}${key.slice(1)}`;
      return this.dataset[attribute] || DEFAULT_LABELS[key];
    }
    fillIn(template, current, total) {
      return template.replace("{current}", current).replace("{total}", total);
    }
    describeSlides() {
      this.slides.forEach((slide, index) => {
        if (!slide.hasAttribute("role")) slide.setAttribute("role", "group");
        if (!slide.hasAttribute("aria-roledescription")) {
          slide.setAttribute("aria-roledescription", this.label("slide"));
        }
        if (!slide.hasAttribute("aria-label")) {
          slide.setAttribute("aria-label", this.fillIn(this.label("position"), index + 1, this.slides.length));
        }
      });
    }
    createControls() {
      this.controls = document.createElement("div");
      this.controls.className = "carousel__controls";
      this.prevButton = this.createButton("prev", this.label("previous"));
      this.prevButton.addEventListener("click", () => this.step(-1));
      this.nextButton = this.createButton("next", this.label("next"));
      this.nextButton.addEventListener("click", () => this.step(1));
      this.controls.append(this.prevButton);
      if (this.hasAttribute("data-counter")) {
        this.counter = document.createElement("span");
        this.counter.className = "carousel__counter";
        this.counter.setAttribute("aria-hidden", "true");
        this.controls.append(this.counter);
      }
      this.controls.append(this.nextButton);
      this.status = document.createElement("p");
      this.status.className = "sr-only";
      this.status.setAttribute("aria-live", "polite");
      this.track.before(this.controls);
      this.append(this.status);
      this.classList.add("carousel--enhanced");
    }
    createButton(direction, label) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = `carousel__btn carousel__btn--${direction}`;
      button.setAttribute("aria-label", label);
      button.innerHTML = `<span class="carousel__icon carousel__icon--${direction}" aria-hidden="true"></span>`;
      return button;
    }
    // Page starts are the slides that act as snap points; CSS decides which.
    pageStarts() {
      const origin = this.slides[0].offsetLeft;
      const maxScroll = this.track.scrollWidth - this.track.clientWidth;
      const starts = this.slides.filter((slide) => getComputedStyle(slide).scrollSnapAlign !== "none").map((slide) => Math.min(slide.offsetLeft - origin, maxScroll));
      return [...new Set(starts)];
    }
    currentPage(starts) {
      const position = this.track.scrollLeft;
      let closest = 0;
      starts.forEach((start, index) => {
        if (Math.abs(start - position) < Math.abs(starts[closest] - position)) {
          closest = index;
        }
      });
      return closest;
    }
    step(direction) {
      const starts = this.pageStarts();
      const target = Math.max(0, Math.min(this.currentPage(starts) + direction, starts.length - 1));
      this.track.scrollTo({
        left: starts[target],
        behavior: this.motionQuery.matches ? "auto" : "smooth"
      });
      this.status.textContent = this.fillIn(this.label("position"), target + 1, starts.length);
    }
    scheduleUpdate() {
      cancelAnimationFrame(this.frame);
      this.frame = requestAnimationFrame(() => this.update());
    }
    update() {
      const { scrollLeft, scrollWidth, clientWidth } = this.track;
      const maxScroll = scrollWidth - clientWidth;
      const scrollable = maxScroll > SCROLL_TOLERANCE;
      this.controls.hidden = !scrollable;
      this.classList.toggle("carousel--static", !scrollable);
      if (!scrollable) return;
      this.prevButton.disabled = scrollLeft <= SCROLL_TOLERANCE;
      this.nextButton.disabled = scrollLeft >= maxScroll - SCROLL_TOLERANCE;
      if (this.counter) {
        const starts = this.pageStarts();
        this.counter.textContent = `${this.currentPage(starts) + 1} / ${starts.length}`;
      }
    }
  };

  // components/04-molecules/carousel/quote-carousel.js
  var QuoteCarousel = class extends Carousel {
  };

  // components/04-molecules/logo-marquee/logo-marquee.js
  var REDUCED_MOTION2 = "(prefers-reduced-motion: reduce)";
  var DEFAULT_LABELS2 = {
    pause: "Logo-Band anhalten",
    play: "Logo-Band fortsetzen"
  };
  var LogoMarquee = class extends HTMLElement {
    connectedCallback() {
      this.list = this.querySelector("[data-marquee-list]");
      if (!this.list) return;
      this.motionQuery = window.matchMedia(REDUCED_MOTION2);
      this.handleMotionChange = () => this.sync();
      this.motionQuery.addEventListener("change", this.handleMotionChange);
      this.sync();
    }
    disconnectedCallback() {
      this.motionQuery?.removeEventListener("change", this.handleMotionChange);
      this.teardown();
    }
    sync() {
      if (this.motionQuery.matches) this.teardown();
      else this.setUp();
    }
    setUp() {
      if (this.clone) return;
      this.clone = this.list.cloneNode(true);
      this.clone.removeAttribute("data-marquee-list");
      this.clone.removeAttribute("aria-label");
      this.clone.setAttribute("aria-hidden", "true");
      this.clone.querySelectorAll("img").forEach((img) => img.alt = "");
      this.list.after(this.clone);
      this.button = document.createElement("button");
      this.button.type = "button";
      this.button.className = "carousel__btn logo-marquee__toggle";
      this.button.innerHTML = '<span class="logo-marquee__icon" aria-hidden="true"></span>';
      this.button.addEventListener("click", () => this.setPaused(!this.paused));
      this.append(this.button);
      this.setPaused(false);
      this.dataset.running = "";
    }
    teardown() {
      this.clone?.remove();
      this.button?.remove();
      this.clone = null;
      this.button = null;
      delete this.dataset.running;
      delete this.dataset.paused;
    }
    setPaused(paused) {
      this.paused = paused;
      this.toggleAttribute("data-paused", paused);
      this.button.setAttribute("aria-pressed", String(paused));
      this.button.setAttribute("aria-label", this.label(paused ? "play" : "pause"));
    }
    label(key) {
      const attribute = `label${key[0].toUpperCase()}${key.slice(1)}`;
      return this.dataset[attribute] || DEFAULT_LABELS2[key];
    }
  };

  // lib/scripts/index.js
  customElements.define("check-to-toggle", CheckToToggle);
  customElements.define("multi-toggler", MultiToggler);
  customElements.define("sub-menu", Submenu);
  customElements.define("menu-toggle", MenuToggle);
  customElements.define("wall-of-consent", WallOfConsent);
  customElements.define("touch-detection", TouchDetection);
  customElements.define("auto-submit-form", AutoSubmitForm);
  customElements.define("audio-player", AudioPlayer);
  customElements.define("content-carousel", Carousel);
  customElements.define("quote-carousel", QuoteCarousel);
  customElements.define("logo-marquee", LogoMarquee);
})();
