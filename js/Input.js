// TLDR Keyboard and mouse state by action name.
export class Input {
  constructor(documentRef, canvas) {
    this.document = documentRef;
    this.canvas = canvas;
    this.keyBindings = {};
    this.heldKeys = new Set();
    this.pressedKeys = new Set();
    this.releasedKeys = new Set();
    this.mouse = {
      x: 0,
      y: 0,
      down: false,
      pressed: false,
      released: false,
      rightPressed: false,
    };

    const updateMousePos = (event) => {
      const rect = this.canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      this.mouse.x = ((event.clientX - rect.left) / rect.width) * this.canvas.width;
      this.mouse.y = ((event.clientY - rect.top) / rect.height) * this.canvas.height;
    };

    this.onKeyDown = (event) => {
      if (!this.heldKeys.has(event.code)) {
        this.pressedKeys.add(event.code);
      }
      this.heldKeys.add(event.code);
      if (this.isBound(event.code)) event.preventDefault();
    };
    this.onKeyUp = (event) => {
      this.heldKeys.delete(event.code);
      this.releasedKeys.add(event.code);
      if (this.isBound(event.code)) event.preventDefault();
    };
    this.pointerId = null;
    this.onMouseMove = (event) => {
      if (this.pointerId !== null && event.pointerId !== this.pointerId) return;
      updateMousePos(event);
    };
    this.onMouseDown = (event) => {
      if (this.pointerId !== null && event.pointerId !== this.pointerId) return;
      updateMousePos(event);
      if (event.button === 2) {
        this.mouse.rightPressed = true;
        event.preventDefault();
        return;
      }
      if (event.button !== 0) {
        return;
      }
      if (!this.mouse.down) {
        this.mouse.pressed = true;
      }
      this.mouse.down = true;
      this.pointerId = event.pointerId ?? null;
      event.preventDefault();
    };
    this.onMouseUp = (event) => {
      if (this.pointerId !== null && event.pointerId !== this.pointerId) return;
      this.pointerId = null;
      updateMousePos(event);
      if (event.button !== 0) {
        return;
      }
      if (this.mouse.down) {
        this.mouse.released = true;
      }
      this.mouse.down = false;
    };
    this.onContextMenu = (event) => {
      event.preventDefault();
    };

    // TLDR Key/mouse up never arrives after focus loss, so release everything.
    this.onBlur = () => {
      this.heldKeys.clear();
      this.mouse.down = false;
      this.pointerId = null;
    };
    this.window = documentRef.defaultView ?? null;
    this.window?.addEventListener("blur", this.onBlur);

    this.document.addEventListener("keydown", this.onKeyDown);
    this.document.addEventListener("keyup", this.onKeyUp);
    this.document.addEventListener("pointercancel", this.onBlur);
    this.document.addEventListener("pointermove", this.onMouseMove);
    this.canvas.addEventListener("pointerdown", this.onMouseDown);
    this.canvas.addEventListener("contextmenu", this.onContextMenu);
    this.document.addEventListener("pointerup", this.onMouseUp);
  }

  isBound(code) {
    return Object.values(this.keyBindings).some((codes) => codes.includes(code));
  }

  setBindings(bindings) {
    this.keyBindings = bindings;
  }

  isHeld(action) {
    const codes = this.keyBindings[action] ?? [];
    return codes.some((code) => this.heldKeys.has(code));
  }

  wasPressed(action) {
    const codes = this.keyBindings[action] ?? [];
    return codes.some((code) => this.pressedKeys.has(code));
  }

  wasReleased(action) {
    const codes = this.keyBindings[action] ?? [];
    return codes.some((code) => this.releasedKeys.has(code));
  }

  rebind(action, codes) {
    this.keyBindings[action] = [...codes];
  }

  endFrame() {
    this.pressedKeys.clear();
    this.releasedKeys.clear();
    this.mouse.pressed = false;
    this.mouse.released = false;
    this.mouse.rightPressed = false;
  }

  destroy() {
    this.window?.removeEventListener("blur", this.onBlur);
    this.document.removeEventListener("keydown", this.onKeyDown);
    this.document.removeEventListener("keyup", this.onKeyUp);
    this.document.removeEventListener("pointercancel", this.onBlur);
    this.document.removeEventListener("pointermove", this.onMouseMove);
    this.canvas.removeEventListener("pointerdown", this.onMouseDown);
    this.canvas.removeEventListener("contextmenu", this.onContextMenu);
    this.document.removeEventListener("pointerup", this.onMouseUp);
  }
}
