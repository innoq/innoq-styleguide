const REDUCED_MOTION = '(prefers-reduced-motion: reduce)'
const SCROLL_TOLERANCE = 2
const DEFAULT_AUTOPLAY_DELAY = 8000
const MIN_AUTOPLAY_DELAY = 2000

const DEFAULT_LABELS = {
  previous: 'Zurück',
  next: 'Weiter',
  slide: 'Folie',
  position: '{current} von {total}',
  pause: 'Automatischen Durchlauf anhalten',
  play: 'Automatischen Durchlauf starten',
  progress: 'Folie wählen',
}

export default class Carousel extends HTMLElement {
  connectedCallback() {
    this.track = this.querySelector('[data-carousel-track]')
    if (!this.track) return

    this.slides = [...this.track.children]
    if (this.slides.length < 2) return

    this.motionQuery = window.matchMedia(REDUCED_MOTION)
    // A cloned element (e.g. a page snapshot) may bring along the controls of the original.
    this.querySelectorAll(':scope > .carousel__controls, :scope > .carousel__status').forEach((element) =>
      element.remove(),
    )
    this.removeAttribute('data-running')
    this.removeAttribute('data-paused')
    this.describeSlides()
    this.createControls()

    this.handleScroll = () => this.scheduleUpdate()
    this.track.addEventListener('scroll', this.handleScroll, { passive: true })
    this.resizeObserver = new ResizeObserver(() => this.scheduleUpdate())
    this.resizeObserver.observe(this.track)

    this.update()
    if (this.toggleButton) this.startAutoplay()
  }

  disconnectedCallback() {
    this.track?.removeEventListener('scroll', this.handleScroll)
    this.resizeObserver?.disconnect()
    this.resizeObserver = null
    this.stopAutoplay()
    cancelAnimationFrame(this.frame)
    this.controls?.remove()
    this.status?.remove()
    this.controls = null
    this.status = null
    this.prevButton = null
    this.nextButton = null
    this.counter = null
    this.progress = null
    this.toggleButton = null
    this.currentIndex = undefined
    this.classList.remove('carousel--enhanced', 'carousel--static')
    this.style.removeProperty('--carousel-autoplay-duration')
    this.removeAttribute('data-running')
    this.removeAttribute('data-paused')
  }

  label(key) {
    const attribute = `label${key[0].toUpperCase()}${key.slice(1)}`
    return this.dataset[attribute] || DEFAULT_LABELS[key]
  }

  fillIn(template, current, total) {
    return template.replace('{current}', current).replace('{total}', total)
  }

  describeSlides() {
    this.slides.forEach((slide, index) => {
      if (!slide.hasAttribute('role')) slide.setAttribute('role', 'group')
      if (!slide.hasAttribute('aria-roledescription')) {
        slide.setAttribute('aria-roledescription', this.label('slide'))
      }
      if (!slide.hasAttribute('aria-label')) {
        slide.setAttribute('aria-label', this.fillIn(this.label('position'), index + 1, this.slides.length))
      }
    })
  }

  createControls() {
    this.controls = document.createElement('div')
    this.controls.className = 'carousel__controls'

    // Clickable progress segments replace the arrows and the counter.
    if (this.hasAttribute('data-progress')) {
      this.progress = document.createElement('div')
      this.progress.className = 'carousel__progress'
      this.progress.setAttribute('role', 'group')
      this.progress.setAttribute('aria-label', this.label('progress'))
      this.controls.classList.add('carousel__controls--progress')
      this.controls.append(this.progress)
    } else {
      this.prevButton = this.createButton('prev', this.label('previous'))
      this.prevButton.addEventListener('click', () => this.interact(() => this.step(-1)))

      this.nextButton = this.createButton('next', this.label('next'))
      this.nextButton.addEventListener('click', () => this.interact(() => this.step(1)))

      this.controls.append(this.prevButton)
      if (this.hasAttribute('data-counter')) {
        this.counter = document.createElement('span')
        this.counter.className = 'carousel__counter'
        this.counter.setAttribute('aria-hidden', 'true')
        this.controls.append(this.counter)
      }
      this.controls.append(this.nextButton)
    }

    // First in the DOM so keyboard users reach it before the slides (WAI carousel pattern).
    if (this.hasAttribute('data-autoplay')) {
      this.toggleButton = this.createButton('toggle', this.label('pause'))
      this.toggleButton.classList.add('carousel__toggle')
      this.toggleButton.addEventListener('click', () => this.setPaused(!this.paused))
      this.controls.prepend(this.toggleButton)
    }

    this.status = document.createElement('p')
    this.status.className = 'carousel__status sr-only'
    this.status.setAttribute('aria-live', 'polite')

    this.track.before(this.controls)
    this.append(this.status)
    this.classList.add('carousel--enhanced')
  }

  createButton(direction, label) {
    const button = document.createElement('button')
    button.type = 'button'
    button.className = `carousel__btn carousel__btn--${direction}`
    button.setAttribute('aria-label', label)
    button.innerHTML = `<span class="carousel__icon carousel__icon--${direction}" aria-hidden="true"></span>`
    return button
  }

  // Page starts are the slides that act as snap points; CSS decides which.
  pageStarts() {
    const origin = this.slides[0].offsetLeft
    const maxScroll = this.track.scrollWidth - this.track.clientWidth
    const starts = this.slides
      .filter((slide) => getComputedStyle(slide).scrollSnapAlign !== 'none')
      .map((slide) => Math.min(slide.offsetLeft - origin, maxScroll))
    return [...new Set(starts)]
  }

  currentPage(starts) {
    const position = this.track.scrollLeft
    let closest = 0
    starts.forEach((start, index) => {
      if (Math.abs(start - position) < Math.abs(starts[closest] - position)) {
        closest = index
      }
    })
    return closest
  }

  step(direction) {
    const starts = this.pageStarts()
    this.goTo(this.currentPage(starts) + direction, starts)
  }

  goTo(page, starts = this.pageStarts(), announce = true) {
    const target = Math.max(0, Math.min(page, starts.length - 1))
    this.track.scrollTo({
      left: starts[target],
      behavior: this.motionQuery.matches ? 'auto' : 'smooth',
    })
    if (announce) this.status.textContent = this.fillIn(this.label('position'), target + 1, starts.length)
  }

  // Manual navigation stops the automatic rotation until play is pressed.
  interact(action) {
    if (this.toggleButton && !this.paused) this.setPaused(true)
    action()
  }

  startAutoplay() {
    const delay = Number.parseInt(this.dataset.autoplay, 10)
    this.delay = delay >= MIN_AUTOPLAY_DELAY ? delay : DEFAULT_AUTOPLAY_DELAY
    this.style.setProperty('--carousel-autoplay-duration', `${this.delay}ms`)
    this.remaining = this.delay
    this.running = false
    this.hovered = false
    this.focused = false
    this.touching = false
    this.swiped = false
    this.visible = false

    const set = (key, value) => () => {
      this[key] = value
      this.syncAutoplay()
    }
    this.handlePointerEnter = set('hovered', true)
    this.handlePointerLeave = set('hovered', false)
    // Focus anywhere but on the toggle holds the rotation, so pressing play still starts it.
    this.handleFocusIn = (event) => {
      this.focused = event.target !== this.toggleButton
      this.syncAutoplay()
    }
    this.handleFocusOut = (event) => {
      const next = event.relatedTarget
      this.focused = Boolean(next) && this.contains(next) && next !== this.toggleButton
      this.syncAutoplay()
    }
    this.handleTouchStart = () => {
      this.touching = true
      this.swiped = true
      this.syncAutoplay()
    }
    this.handleTouchEnd = set('touching', false)
    // Only horizontal wheel movement scrolls the track; vertical page scrolling is ignored.
    this.handleWheel = (event) => {
      if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) this.interact(() => {})
    }
    this.handleVisibility = () => this.syncAutoplay()

    this.track.addEventListener('pointerenter', this.handlePointerEnter)
    this.track.addEventListener('pointerleave', this.handlePointerLeave)
    this.addEventListener('focusin', this.handleFocusIn)
    this.addEventListener('focusout', this.handleFocusOut)
    this.track.addEventListener('touchstart', this.handleTouchStart, { passive: true })
    this.track.addEventListener('touchend', this.handleTouchEnd)
    this.track.addEventListener('touchcancel', this.handleTouchEnd)
    this.track.addEventListener('wheel', this.handleWheel, { passive: true })
    document.addEventListener('visibilitychange', this.handleVisibility)

    this.intersectionObserver = new IntersectionObserver(
      ([entry]) => {
        this.visible = entry.isIntersecting
        this.syncAutoplay()
      },
      { threshold: 0.5 },
    )
    this.intersectionObserver.observe(this)

    this.setPaused(this.motionQuery.matches)
  }

  stopAutoplay() {
    clearTimeout(this.timer)
    this.timer = null
    this.running = false
    this.intersectionObserver?.disconnect()
    this.intersectionObserver = null
    if (!this.handlePointerEnter) return
    this.track.removeEventListener('pointerenter', this.handlePointerEnter)
    this.track.removeEventListener('pointerleave', this.handlePointerLeave)
    this.removeEventListener('focusin', this.handleFocusIn)
    this.removeEventListener('focusout', this.handleFocusOut)
    this.track.removeEventListener('touchstart', this.handleTouchStart)
    this.track.removeEventListener('touchend', this.handleTouchEnd)
    this.track.removeEventListener('touchcancel', this.handleTouchEnd)
    this.track.removeEventListener('wheel', this.handleWheel)
    document.removeEventListener('visibilitychange', this.handleVisibility)
    this.handlePointerEnter = null
  }

  setPaused(paused) {
    this.paused = paused
    this.toggleAttribute('data-paused', paused)
    this.toggleButton.setAttribute('aria-label', this.label(paused ? 'play' : 'pause'))
    if (paused) this.remaining = this.delay
    this.syncAutoplay()
  }

  // A pausable timer; the progress fill animation runs only while [data-running] is set.
  syncAutoplay() {
    const held = this.hovered || this.focused || this.touching
    const running =
      !this.paused && !held && this.visible && !document.hidden && !this.classList.contains('carousel--static')
    if (running === this.running) return

    this.running = running
    this.toggleAttribute('data-running', running)
    if (running) {
      this.armTimer()
    } else {
      clearTimeout(this.timer)
      this.remaining = Math.max(0, this.remaining - (performance.now() - this.timerStart))
    }
  }

  armTimer() {
    clearTimeout(this.timer)
    this.timerStart = performance.now()
    this.timer = setTimeout(() => this.advance(), this.remaining)
  }

  advance() {
    this.swiped = false
    const starts = this.pageStarts()
    const current = this.currentPage(starts)
    this.goTo(current + 1 < starts.length ? current + 1 : 0, starts, false)
    // Re-arm in case the scroll does not change the page; a page change re-arms it anyway.
    this.restartAutoplay()
  }

  // Called when the visible page changes, however that happened.
  restartAutoplay() {
    if (!this.toggleButton) return
    this.remaining = this.delay
    if (this.running) this.armTimer()
  }

  renderProgress(count, current) {
    if (this.progress.children.length !== count) {
      const focusedIndex = [...this.progress.children].indexOf(document.activeElement)
      this.progress.replaceChildren(
        ...Array.from({ length: count }, (_, index) => {
          const segment = document.createElement('button')
          segment.type = 'button'
          segment.className = 'carousel__segment'
          const ownLabel = count === this.slides.length && this.slides[index].dataset.carouselLabel
          segment.setAttribute(
            'aria-label',
            ownLabel || `${this.label('slide')} ${this.fillIn(this.label('position'), index + 1, count)}`,
          )
          segment.innerHTML = '<span class="carousel__segment-fill"></span>'
          segment.addEventListener('click', () => this.interact(() => this.goTo(index)))
          return segment
        }),
      )
      if (focusedIndex >= 0) this.progress.children[Math.min(focusedIndex, count - 1)].focus()
      this.currentIndex = undefined
    }
    ;[...this.progress.children].forEach((segment, index) => {
      if (index === current) segment.setAttribute('aria-current', 'true')
      else segment.removeAttribute('aria-current')
    })
  }

  scheduleUpdate() {
    cancelAnimationFrame(this.frame)
    this.frame = requestAnimationFrame(() => this.update())
  }

  update() {
    const { scrollLeft, scrollWidth, clientWidth } = this.track
    const maxScroll = scrollWidth - clientWidth
    const scrollable = maxScroll > SCROLL_TOLERANCE

    this.controls.hidden = !scrollable
    this.classList.toggle('carousel--static', !scrollable)
    if (this.handlePointerEnter) this.syncAutoplay()
    if (!scrollable) return

    if (this.prevButton) {
      this.prevButton.disabled = scrollLeft <= SCROLL_TOLERANCE
      this.nextButton.disabled = scrollLeft >= maxScroll - SCROLL_TOLERANCE
    }
    if (!this.counter && !this.progress && !this.toggleButton) return

    const starts = this.pageStarts()
    const current = this.currentPage(starts)
    if (this.counter) this.counter.textContent = `${current + 1} / ${starts.length}`
    if (this.progress) this.renderProgress(starts.length, current)
    if (current !== this.currentIndex) {
      // A swipe that changes the page counts as manual navigation.
      if (this.swiped && this.currentIndex !== undefined && this.toggleButton && !this.paused) this.setPaused(true)
      this.currentIndex = current
      this.restartAutoplay()
    }
  }
}
