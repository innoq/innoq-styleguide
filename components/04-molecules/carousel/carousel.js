const REDUCED_MOTION = '(prefers-reduced-motion: reduce)'
const SCROLL_TOLERANCE = 2

const DEFAULT_LABELS = {
  previous: 'Zurück',
  next: 'Weiter',
  slide: 'Folie',
  position: '{current} von {total}',
}

export default class Carousel extends HTMLElement {
  connectedCallback() {
    this.track = this.querySelector('[data-carousel-track]')
    if (!this.track) return

    this.slides = [...this.track.children]
    if (this.slides.length < 2) return

    this.motionQuery = window.matchMedia(REDUCED_MOTION)
    this.describeSlides()
    this.createControls()

    this.handleScroll = () => this.scheduleUpdate()
    this.track.addEventListener('scroll', this.handleScroll, { passive: true })
    this.resizeObserver = new ResizeObserver(() => this.scheduleUpdate())
    this.resizeObserver.observe(this.track)

    this.update()
  }

  disconnectedCallback() {
    this.track?.removeEventListener('scroll', this.handleScroll)
    this.resizeObserver?.disconnect()
    this.resizeObserver = null
    cancelAnimationFrame(this.frame)
    this.controls?.remove()
    this.status?.remove()
    this.controls = null
    this.status = null
    this.classList.remove('carousel--enhanced', 'carousel--static')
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

    this.prevButton = this.createButton('prev', this.label('previous'))
    this.prevButton.addEventListener('click', () => this.step(-1))

    this.nextButton = this.createButton('next', this.label('next'))
    this.nextButton.addEventListener('click', () => this.step(1))

    this.controls.append(this.prevButton)
    if (this.hasAttribute('data-counter')) {
      this.counter = document.createElement('span')
      this.counter.className = 'carousel__counter'
      this.counter.setAttribute('aria-hidden', 'true')
      this.controls.append(this.counter)
    }
    this.controls.append(this.nextButton)

    this.status = document.createElement('p')
    this.status.className = 'sr-only'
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
    const target = Math.max(0, Math.min(this.currentPage(starts) + direction, starts.length - 1))
    this.track.scrollTo({
      left: starts[target],
      behavior: this.motionQuery.matches ? 'auto' : 'smooth',
    })
    this.status.textContent = this.fillIn(this.label('position'), target + 1, starts.length)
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
    if (!scrollable) return

    this.prevButton.disabled = scrollLeft <= SCROLL_TOLERANCE
    this.nextButton.disabled = scrollLeft >= maxScroll - SCROLL_TOLERANCE

    if (this.counter) {
      const starts = this.pageStarts()
      this.counter.textContent = `${this.currentPage(starts) + 1} / ${starts.length}`
    }
  }
}
