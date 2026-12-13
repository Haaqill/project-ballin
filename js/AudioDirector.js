import { EVENT_SOUNDS, MUSIC_EVENTS } from "./audioEvents.js";

// TLDR Subscribes audioEvents.js tables to the bus and drives an Audio engine. No sound logic of its own.
export class AudioDirector {
  constructor(audio, bus) {
    this.audio = audio;
    this.memory = {};
    this.unsubscribers = [];
    for (const [event, soundsFor] of Object.entries(EVENT_SOUNDS)) {
      this.unsubscribers.push(bus.on(event, (payload) => this.playCues(soundsFor(payload, this.memory))));
    }
    for (const [event, react] of Object.entries(MUSIC_EVENTS)) {
      this.unsubscribers.push(bus.on(event, (payload) => react(payload, this.audio)));
    }
  }

  playCues(cues) {
    for (const entry of cues) {
      if (typeof entry === "string") this.audio.play(entry);
      else this.audio.play(entry.sound, entry.options);
    }
  }

  destroy() {
    for (const unsubscribe of this.unsubscribers) unsubscribe();
    this.unsubscribers = [];
  }
}
