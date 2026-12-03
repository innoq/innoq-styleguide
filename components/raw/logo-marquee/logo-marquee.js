const REDUCED_MOTION = '(prefers-reduced-motion: reduce)'

const DEFAULT_LABELS = {
  pause: 'Logo-Band anhalten',
  play: 'Logo-Band fortsetzen',
}

export default class LogoMarquee extends HTMLElement {
  connectedCallback() {
    this.list = this.querySelector('[data-marquee-list]')
    if (!this.list) return

    this.motionQuery = window.matchMedia(REDUCED_MOTION)
    this.handleMotionChange = () => this.sync()
    this.motionQuery.addEventListener('change', this.handleMotionChange)
    this.sync()
  }

  disconnectedCallback() {
    this.motionQuery?.removeEventListener('change', this.handleMotionChange)
    this.teardown()
  }

  sync() {
    if (this.motionQuery.matches) this.teardown()
    else this.setUp()
  }

  setUp() {
    if (this.clone) return

    this.clone = this.list.cloneNode(true)
    this.clone.removeAttribute('data-marquee-list')
    this.clone.removeAttribute('aria-label')
    this.clone.setAttribute('aria-hidden', 'true')
    this.clone.querySelectorAll('img').forEach((img) => (img.alt = ''))
    this.list.after(this.clone)

    this.button = document.createElement('button')
    this.button.type = 'button'
    this.button.className = 'carousel__btn logo-marquee__toggle'
    this.button.innerHTML = '<span class="logo-marquee__icon" aria-hidden="true"></span>'
    this.button.addEventListener('click', () => this.setPaused(!this.paused))
    this.append(this.button)

    this.setPaused(false)
    this.dataset.running = ''
  }

  teardown() {
    this.clone?.remove()
    this.button?.remove()
    this.clone = null
    this.button = null
    delete this.dataset.running
    delete this.dataset.paused
  }

  setPaused(paused) {
    this.paused = paused
    this.toggleAttribute('data-paused', paused)
    this.button.setAttribute('aria-pressed', String(paused))
    this.button.setAttribute('aria-label', this.label(paused ? 'play' : 'pause'))
  }

  label(key) {
    const attribute = `label${key[0].toUpperCase()}${key.slice(1)}`
    return this.dataset[attribute] || DEFAULT_LABELS[key]
  }
}
