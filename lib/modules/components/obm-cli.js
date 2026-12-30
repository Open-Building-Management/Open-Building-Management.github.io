import { typeWriterHuman } from "../typewriter.js";
import { t } from "../locales/locales.js";
import { predict } from '../tensorflow.js';

const START = 7;
const STOP = 17;

const MONDAY = 1;
const TUESDAY = 2;
const WEDNESDAY = 3;
const THURSDAY = 4;
const FRIDAY = 5;
const SATURDAY = 6;
const SUNDAY = 0;

const OPEN_DAYS = [
    MONDAY,
    TUESDAY,
    WEDNESDAY,
    THURSDAY,
    FRIDAY
];

const EVENTS = ["input", "keyup", "click", "focus"];

/**
 * Calcule le nombre d'heures avant le prochain
 * changement d'état du bâtiment.
 *
 * @param {number} hour Heure décimale (ex. 14.5 = 14h30)
 * @param {number} day Jour de la semaine (0 = dimanche, 6 = samedi)
 * @returns {number} Nombre d'heures avant le changement
 */
function hoursUntilStateChange(hour, day) {
  const isOpenDay = OPEN_DAYS.includes(day);
  const isOpen = isOpenDay && hour >= START && hour < STOP;

  if (isOpen) {
    return STOP - hour;
  }

  // Recherche de la prochaine ouverture
  let hours = 0;
  let currentDay = day;
  let currentHour = hour;

  for (let i = 0; i < 7; i++) {
    if (OPEN_DAYS.includes(currentDay)) {
      if (currentHour < START) {
        hours += START - currentHour;
        return hours;
      }
    }

    // Passage au jour suivant
    hours += 24 - currentHour;
    currentHour = 0;               
    currentDay = (currentDay + 1) % 7;
  }

  return hours;
}

function occupancy(hour, day) {
  if (OPEN_DAYS.includes(day))
    if (hour >= START && hour < STOP) return 1
  return 0
}


export class ObmCli extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode:'open' });
    this.name = this.getAttribute("name") || "obm-cli";
    this.modelUrl = this.getAttribute("model-url")
    this.shadowRoot.innerHTML = `
      <style>
        :host {
          display: flex;
          flex-direction: column;
          height: 100%;
          min-height: 350px;
          color: #000;
          background: #eee;
          font-family: monospace;
          border-radius: 8px;
        }

        #output {
          flex: 1;
          min-height: 0;
          overflow-y: auto;
          padding: 1rem;
          white-space: pre-wrap;
        }

        #prompt {
          position: relative;
          display: flex;
          align-items: center;
          padding: 0.75rem 1rem;
          background: #111;
          border-top: 1px solid #444;
          border-radius: 8px;
        }

        #prompt span {
          margin-right: 0.5rem;
          color: #7cfc98;
        }

        #command {
          flex: 1;
          min-width: 0;
          border: none;
          outline: none;
          background: transparent;
          color: white;
          font: inherit;
          caret-color: transparent;
        }

        #command:focus {
          outline: none;
        }

        .cursor {
          position: absolute;
          width: 0.6em;
          height: 1em;
          background: #7cfc98;
          pointer-events: none;
          margin-left: 2px;
          animation: blink 1s steps(2, start) infinite;
        }

        @keyframes blink {
          50% { opacity: 0; }
        }

      </style>

      <div id="output"></div>

      <form id="prompt">
        <span>${this.name}:$</span>
        <input
          id="command"
          type="text"
          autocomplete="off"
          spellcheck="false"
        >
        <span class="cursor"></span>
      </form>
    `;
 
    this.setPoint = 20;
    this.form = this.shadowRoot.querySelector('#prompt');
    this.input = this.shadowRoot.querySelector('#command');
    this.cursor = this.shadowRoot.querySelector('.cursor');
    this.updateCursor = this.updateCursor.bind(this);
    // lang managed through jekyll
    this.locale = document.documentElement.lang || 'en';
    // lang managed through javascript
    this.handleLocaleChange = this.handleLocaleChange.bind(this);
  }

  handleLocaleChange(event) {
    this.locale = event.detail.locale;
    console.log('Nouvelle langue :', this.locale);
  }

  handleSubmit = async (event) => {
    event.preventDefault();
    const command = this.input.value.trim();

    if (!command) return;

    await this.execute(command);
    this.input.value = '';
    this.updateCursor();
  };

  initEvents() {
    this.form.addEventListener('submit', this.handleSubmit);
    for (const event of EVENTS) {
      this.input.addEventListener(event, this.updateCursor);
    };
    document.addEventListener(
        'obm-locale-changed',
        this.handleLocaleChange
    );
  }

  removeEvents() {
    this.form.removeEventListener('submit', this.handleSubmit);
    for (const event of EVENTS) {
      this.input.removeEventListener(event, this.updateCursor);
    };
    document.removeEventListener(
        'obm-locale-changed',
        this.handleLocaleChange
    );
  }

  updateCursor() {
    const style = getComputedStyle(this.input);
    const ctx = document.createElement('canvas').getContext('2d');
    ctx.font = style.font;

    const text = this.input.value.substring(
        0, this.input.selectionStart
    );
    const width = ctx.measureText(text).width;
    this.cursor.style.left = `${this.input.offsetLeft + width}px`;
    let fit = (this.input.offsetHeight - this.cursor.offsetHeight) / 2;
    this.cursor.style.top = `${this.input.offsetTop + fit}px`;
  }

  async execute(command) {
    const output = this.shadowRoot.querySelector('#output');
    const predictTips = `predict <${t("cli.outdoor")}> <${t("cli.indoor")}>`;
    const setpointTips = `setpoint <${t("cli.setpoint")}>`;

    if (command === 'clear') {
      output.textContent = '';
      return;
    }

    this.write(`\n${this.name}:$ ${command}\n`);

    const [action, ...args] = command.split(/\s+/);
    const values = args.map(Number);

    switch (action) {
      case 'whoami':
        this.write('I am a dense network specialized in optimal restart\n');
        this.write('My job is to predict when to start heating when your building is empty\n')
        this.write('The game is to reach the setpoint when people begin to work, not more, not less\n');
        break;

      case 'help':
        this.write(`- clear\n`);
        this.write(`- ${predictTips}\n`);
        this.write(`- ${setpointTips}\n`);
        this.write(`- whoami\n`);
        break;

      case 'predict':
        if (values.length !== 2 || values.some(value => !Number.isFinite(value))) {
          this.write(`Usage: ${predictTips}\n`);
          break;
        }
        this.write(`${t("cli.predicting")}\n`);
        await this.predict(...values);
        break;
      
      case 'setpoint':
        if (values.length !== 1 || values.some(value => !Number.isFinite(value))) {
          this.write(`Usage: ${setpointTips}\n`);
          break;
        }
        this.setPoint = values[0];
        this.write(`${t("cli.new_setpoint")} ${this.setPoint}°C\n`);
        break;

      default:
        this.write(`${t("cli.unknown_cmd")} : ${action}\n`);
    }
  }

  write(text) {
    const output = this.shadowRoot.querySelector('#output');
    output.textContent += text;
    output.scrollTop = output.scrollHeight;
  }

  async predict(Text, Tint, typewrite = false) {
    const now = new Date();
    const hour = now.getHours();
    const minutes = now.getMinutes();
    const year = now.getFullYear();
    const month = now.getMonth() + 1;
    const dayOfMonth = now.getDate();
    const options = { weekday: "long" };
    const day = new Intl.DateTimeFormat(
      this.locale,
      options
    ).format(now);
    const remainingHours = hoursUntilStateChange(hour + minutes / 60, now.getDay());
    const agenda = occupancy(hour + minutes / 60, now.getDay());
    const result = await predict(this.modelUrl, Text, Tint, agenda*this.setPoint, remainingHours);

    let textCli = Array(`${day} ${dayOfMonth}/${month}/${year} ${hour}h${minutes}`);
    textCli.push(`${t("cli.occupancy_return")} ${remainingHours.toFixed(2)} h`);
    textCli.push(`${t("cli.occupancy")}: ${agenda}`);
    textCli.push(`${t("cli.setpoint")} : ${this.setPoint}°C`);
    let icon = `🌡️`;
    if (Text < 0) {
        icon = `❄️`;
    }
    textCli.push(`${icon} ${Text} °C`);
    textCli.push(`🏠 ${Tint} °C`);
    let action = "🔴";
    if (result.action) action = "🟢";
    textCli.push(`${t("cli.heating")}  ${action}\n`);

    const output = this.shadowRoot.querySelector('#output');
    if (typewrite) {
      typeWriterHuman({
        text: textCli.join("\n"),
        onUpdate: text => {
          output.textContent = text;
        }
      });
    } else {
        this.write(textCli.join("\n"));
    }
    
  }

  async connectedCallback() {
    this.initEvents();
    this.updateCursor();
    try {
      await this.predict(12, 18, true);
    } catch (error) {
      console.error('Unable to initialize the CLI prediction:', error);
      this.write(`${t("cli.unable_to_load_cli")}\n`);
    }
  }

  disconnectedCallback() {
    this.removeEvents();
  }
}

if (!customElements.get('obm-cli')) customElements.define('obm-cli', ObmCli);
