// TLDR Base class for level entities.
export class Entity {
  constructor({ x = 0, y = 0, width = 0, height = 0, tag = "entity" } = {}) {
    this.x = x;
    this.y = y;
    this.width = width;
    this.height = height;
    this.vx = 0;
    this.vy = 0;
    this.tag = tag;
  }
  update() {}
  render() {}
}
