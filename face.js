'use strict';

class FaceReadout {
  reset() {
    this.samples = [];
    this.baseline = null;
    this.pending = '';
    this.visible = 'Relax your face';
    this.lastSeen = 0;
  }
  constructor() { this.reset(); }

  read(points, dist, now) {
    if (!points) {
      this.pending = '';
      if (!this.baseline) this.samples = [];
      return 'Out of frame';
    }
    if (this.lastSeen && now - this.lastSeen > 1800) this.reset();
    this.lastSeen = now;
    const length = (a,b) => dist(points[a], points[b]);
    const ratio = (a,b,c,d) => length(a,b) / Math.max(.001,length(c,d));
    const measures = {
      left: ratio(386,374,362,263), right: ratio(159,145,33,133),
      brow: (length(105,159) + length(334,386)) / Math.max(.001,length(33,263)),
      width: ratio(61,291,234,454), jaw: ratio(13,14,61,291)
    };
    if (!this.baseline) {
      this.samples.push(measures);
      if (this.samples.length < 12) return 'Relax your face · ' + this.samples.length + '/12';
      this.baseline = Object.fromEntries(Object.keys(measures).map(key =>
        [key, this.samples.map(s => s[key]).sort((a,b) => a-b)[6]]));
    }
    const b = this.baseline;
    const left = measures.left < Math.max(.09,b.left * .55);
    const right = measures.right < Math.max(.09,b.right * .55);
    const signals = [];
    if (left || right) signals.push(left && right ? 'Eyes closed' : left ? 'Left wink' : 'Right wink');
    if (measures.brow > b.brow * 1.20 + .012) signals.push('Brows raised');
    const lipCenter = (points[13].y + points[14].y) / 2;
    const corners = (points[61].y + points[291].y) / 2;
    if (measures.width > b.width * 1.08 && lipCenter > corners) signals.push('Smile');
    else if (measures.width < b.width * .82) signals.push('Lips pursed');
    if (measures.jaw > Math.max(.23,b.jaw + .17)) signals.push('Mouth open');
    const label = signals.join(' · ') || 'Neutral';
    if (label === this.pending) this.visible = label;
    this.pending = label;
    return this.visible;
  }
}
