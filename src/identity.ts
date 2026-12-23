// A ticket becomes permanently invalid on identity change even when the first address later returns.
export class SessionFence {
  private generation = 0;
  private reads = 0;
  reset() {
    this.generation++;
    this.hide();
  }
  hide() {
    this.reads++;
  }
  ticket() {
    const generation = this.generation,
      reads = this.reads;
    return {
      sameAccount: () => generation === this.generation,
      current: () => generation === this.generation && reads === this.reads,
    };
  }
}
