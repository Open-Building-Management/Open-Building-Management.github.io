class ObmCardCarousel extends HTMLElement {
  constructor() {
    super();

    this.attachShadow({ mode: "open" }).innerHTML = `
      <style>
        :host {
          display: block;
          position: relative;
          --card-gap: 1.5rem;
        }

        .viewport {
          position: relative;
          overflow: hidden;
          padding-top: 5px;
          box-sizing: border-box;
          width: 100%;
          touch-action: pan-y;
        }

        .track {
          display: flex;
          gap: var(--card-gap);
          width: 100%;
          transition: transform 400ms ease;
          will-change: transform;
        }

        @media (prefers-reduced-motion: reduce) {
          .track {
            transition: none;
          }
        }

        ::slotted(.carousel-slide) {
          display: flex;
          flex: 0 0 calc((100% - var(--card-gap)) / 2);
          min-width: 0;
          box-sizing: border-box;
        }

        .arrow {
          position: absolute;
          z-index: 2;
          top: 50%;
          transform: translateY(-50%);
          display: flex;
          align-items: center;
          justify-content: center;
          width: 42px;
          height: 42px;
          border: 0;
          border-radius: 50%;
          background: white;
          color: #222;
          box-shadow: 0 2px 8px rgba(0,0,0,.2);
          font-size: 24px;
          cursor: pointer;
          opacity: .9;
        }

        .arrow:hover {
          opacity: 1;
        }

        .arrow:disabled {
          opacity: 0;
          pointer-events: none;
        }

        .prev {
          left: 8px;
        }

        .next {
          right: 8px;
        }

        @media (max-width: 700px) {
          ::slotted(.carousel-slide) {
            flex-basis: 100%;
          }
        }

      </style>

      <div class="viewport">
        <div class="track">
          <slot></slot>
        </div>

        <button class="arrow prev"
                type="button"
                aria-label="Carte précédente">
          ‹
        </button>

        <button class="arrow next"
                type="button"
                aria-label="Carte suivante">
          ›
        </button>
      </div>
    `;

    this.slotElement = this.shadowRoot.querySelector("slot");
    this.track = this.shadowRoot.querySelector(".track");
    this.viewport = this.shadowRoot.querySelector(".viewport");
    this.prevButton = this.shadowRoot.querySelector(".prev");
    this.nextButton = this.shadowRoot.querySelector(".next");

    this.slides = [];
    this.index = 0;

    this.prevButton.addEventListener("click", () => {
      this.show(this.index - 1);
    });

    this.nextButton.addEventListener("click", () => {
      this.show(this.index + 1);
    });

    this.slotElement.addEventListener("slotchange", () => {
      this.refresh();
    });

    // Gestion du glissement tactile
    this.startX = null;

    this.viewport.addEventListener("pointerdown", (event) => {
      if (event.pointerType !== "touch") return;

      this.startX = event.clientX;
      this.viewport.setPointerCapture(event.pointerId);
    });

    this.viewport.addEventListener("pointerup", (event) => {
      if (this.startX === null) return;

      const distance = event.clientX - this.startX;

      if (Math.abs(distance) > 45) {
        this.show(this.index + (distance < 0 ? 1 : -1));
      }

      this.startX = null;
    });

    this.viewport.addEventListener("pointercancel", () => {
      this.startX = null;
    });

    this.resizeObserver = new ResizeObserver(() => {
      this.updatePosition();
    });
  }

  connectedCallback() {
    this.resizeObserver.observe(this.viewport);
    this.refresh();
  }

  disconnectedCallback() {
    this.resizeObserver.disconnect();
  }

  getVisibleCount() {
    return this.viewport.clientWidth <= 700 ? 1 : 2;
  }

  refresh() {
    this.slides = [...this.children].filter((el) =>
      el.classList.contains("carousel-slide")
    );

    const maxIndex = Math.max(
      0,
      this.slides.length - this.getVisibleCount()
    );

    this.index = Math.min(this.index, maxIndex);

    this.updatePosition();
  }

  show(index) {
    const maxIndex = Math.max(
      0,
      this.slides.length - this.getVisibleCount()
    );

    this.index = Math.max(0, Math.min(index, maxIndex));

    this.updatePosition();
  }

  updatePosition() {
    if (!this.slides.length) return;

    const firstSlide = this.slides[0];
    const slideWidth = firstSlide.getBoundingClientRect().width;

    const styles = getComputedStyle(this.track);
    const gap = parseFloat(styles.columnGap) || 0;

    const offset = this.index * (slideWidth + gap);

    this.track.style.transform = `translateX(-${offset}px)`;

    this.prevButton.disabled = this.index === 0;

    this.nextButton.disabled =
      this.index >= this.slides.length - this.getVisibleCount();
  }
}

customElements.define("obm-card-carousel", ObmCardCarousel);
