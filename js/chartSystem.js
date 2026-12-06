(function (root) {
  'use strict';

  const NS = (root.DataDetective = root.DataDetective || {});

  const CHART_COLORS = ['#38bdf8', '#facc15', '#4ade80', '#f472b6', '#a78bfa'];

  class ChartSystem {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas ? canvas.getContext('2d') : null;
      this.animProgress = 1;
      this.animFrameId = null;
      this.currentChart = null;
    }

    render(chartConfig, animate = true) {
      this.currentChart = chartConfig;
      if (!this.ctx) return;

      if (this.animFrameId && typeof cancelAnimationFrame !== 'undefined') {
        cancelAnimationFrame(this.animFrameId);
      }

      if (!animate || typeof requestAnimationFrame === 'undefined') {
        this.animProgress = 1;
        this._draw(1);
        return;
      }

      const start = performance.now();
      const duration = 420;
      const step = (now) => {
        const t = Math.min(1, (now - start) / duration);
        // Ease out cubic
        this.animProgress = 1 - Math.pow(1 - t, 3);
        this._draw(this.animProgress);
        if (t < 1) {
          this.animFrameId = requestAnimationFrame(step);
        }
      };
      this.animFrameId = requestAnimationFrame(step);
    }

    _draw(progress) {
      const ctx = this.ctx;
      const chart = this.currentChart;
      if (!ctx || !chart) return;

      const w = this.canvas.width;
      const h = this.canvas.height;
      ctx.clearRect(0, 0, w, h);

      // Background card
      ctx.fillStyle = '#0b1224';
      ctx.fillRect(0, 0, w, h);

      if (chart.type === 'bar') {
        this._drawBarChart(ctx, w, h, chart, progress);
      } else if (chart.type === 'groupedBar') {
        this._drawGroupedBarChart(ctx, w, h, chart, progress);
      } else if (chart.type === 'line') {
        this._drawLineChart(ctx, w, h, chart, progress);
      } else if (chart.type === 'pie') {
        this._drawPieChart(ctx, w, h, chart, progress);
      }
    }

    _drawAxes(ctx, pad, plotW, plotH, maxVal, yLabel) {
      const steps = 4;
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.18)';
      ctx.fillStyle = '#94a3b8';
      ctx.font = '600 11px Segoe UI, sans-serif';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';

      for (let i = 0; i <= steps; i += 1) {
        const y = pad.top + plotH - (i / steps) * plotH;
        const val = Math.round((i / steps) * maxVal);
        ctx.beginPath();
        ctx.moveTo(pad.left, y);
        ctx.lineTo(pad.left + plotW, y);
        ctx.stroke();
        ctx.fillText(String(val), pad.left - 8, y);
      }

      // Main X & Y axis lines
      ctx.strokeStyle = 'rgba(203, 213, 225, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(pad.left, pad.top);
      ctx.lineTo(pad.left, pad.top + plotH);
      ctx.lineTo(pad.left + plotW, pad.top + plotH);
      ctx.stroke();

      if (yLabel) {
        ctx.save();
        ctx.translate(15, pad.top + plotH / 2);
        ctx.rotate(-Math.PI / 2);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#cbd5e1';
        ctx.font = '700 11px Segoe UI, sans-serif';
        ctx.fillText(yLabel, 0, 0);
        ctx.restore();
      }
    }

    _niceMax(values) {
      const rawMax = Math.max(...values, 1);
      if (rawMax <= 10) return Math.ceil(rawMax / 2) * 2 + 2;
      if (rawMax <= 40) return Math.ceil(rawMax / 10) * 10;
      return Math.ceil(rawMax / 10) * 10 + 10;
    }

    _drawBarChart(ctx, w, h, chart, progress) {
      const pad = { top: 28, right: 20, bottom: 44, left: 52 };
      const plotW = w - pad.left - pad.right;
      const plotH = h - pad.top - pad.bottom;
      const items = chart.data;
      const maxVal = this._niceMax(items.map((d) => d.value));

      this._drawAxes(ctx, pad, plotW, plotH, maxVal, chart.yAxisLabel);

      const slotW = plotW / items.length;
      const barW = Math.min(54, slotW * 0.56);

      items.forEach((item, idx) => {
        const bx = pad.left + idx * slotW + (slotW - barW) / 2;
        const targetH = (item.value / maxVal) * plotH;
        const bh = targetH * progress;
        const by = pad.top + plotH - bh;
        const color = CHART_COLORS[idx % CHART_COLORS.length];

        // Bar
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.roundRect(bx, by, barW, Math.max(0, bh), [6, 6, 0, 0]);
        ctx.fill();

        // Value label above bar
        ctx.fillStyle = '#f8fafc';
        ctx.font = '800 13px Segoe UI, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillText(String(item.value), bx + barW / 2, by - 5);

        // Category label below axis
        ctx.fillStyle = '#e2e8f0';
        ctx.font = '700 12px Segoe UI, sans-serif';
        ctx.textBaseline = 'top';
        ctx.fillText(item.label, bx + barW / 2, pad.top + plotH + 10);
      });
    }

    _drawGroupedBarChart(ctx, w, h, chart, progress) {
      const pad = { top: 38, right: 20, bottom: 44, left: 52 };
      const plotW = w - pad.left - pad.right;
      const plotH = h - pad.top - pad.bottom;
      const groups = chart.data;
      const series = chart.series; // e.g., ['Monday', 'Tuesday']
      const allValues = [];
      groups.forEach((g) => g.values.forEach((v) => allValues.push(v)));
      const maxVal = this._niceMax(allValues);

      // Legend at top
      let legX = pad.left;
      series.forEach((name, sIdx) => {
        const color = CHART_COLORS[sIdx % CHART_COLORS.length];
        ctx.fillStyle = color;
        ctx.fillRect(legX, 10, 14, 14);
        ctx.fillStyle = '#f8fafc';
        ctx.font = '700 12px Segoe UI, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(name, legX + 20, 17);
        legX += 110;
      });

      this._drawAxes(ctx, pad, plotW, plotH, maxVal, chart.yAxisLabel);

      const groupSlotW = plotW / groups.length;
      const barW = Math.min(44, (groupSlotW * 0.65) / series.length);
      const gap = 8;

      groups.forEach((group, gIdx) => {
        const totalGroupBarW = series.length * barW + (series.length - 1) * gap;
        const startX = pad.left + gIdx * groupSlotW + (groupSlotW - totalGroupBarW) / 2;

        group.values.forEach((val, sIdx) => {
          const bx = startX + sIdx * (barW + gap);
          const bh = (val / maxVal) * plotH * progress;
          const by = pad.top + plotH - bh;
          ctx.fillStyle = CHART_COLORS[sIdx % CHART_COLORS.length];
          ctx.beginPath();
          ctx.roundRect(bx, by, barW, Math.max(0, bh), [5, 5, 0, 0]);
          ctx.fill();

          ctx.fillStyle = '#f8fafc';
          ctx.font = '800 12px Segoe UI, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'bottom';
          ctx.fillText(String(val), bx + barW / 2, by - 4);
        });

        ctx.fillStyle = '#e2e8f0';
        ctx.font = '700 13px Segoe UI, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillText(group.label, pad.left + gIdx * groupSlotW + groupSlotW / 2, pad.top + plotH + 10);
      });
    }

    _drawLineChart(ctx, w, h, chart, progress) {
      const pad = { top: 30, right: 28, bottom: 44, left: 54 };
      const plotW = w - pad.left - pad.right;
      const plotH = h - pad.top - pad.bottom;
      const items = chart.data;
      const maxVal = this._niceMax(items.map((d) => d.value));

      this._drawAxes(ctx, pad, plotW, plotH, maxVal, chart.yAxisLabel);

      const points = items.map((item, idx) => {
        const x = pad.left + (idx / Math.max(1, items.length - 1)) * plotW;
        const y = pad.top + plotH - (item.value / maxVal) * plotH;
        return { x, y, label: item.label, value: item.value, unit: chart.unit || '' };
      });

      // Clipped animated reveal from left to right
      ctx.save();
      ctx.beginPath();
      ctx.rect(pad.left - 12, 0, (plotW + 24) * progress, h);
      ctx.clip();

      // Area gradient under line
      const grad = ctx.createLinearGradient(0, pad.top, 0, pad.top + plotH);
      grad.addColorStop(0, 'rgba(56, 189, 248, 0.35)');
      grad.addColorStop(1, 'rgba(56, 189, 248, 0.02)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(points[0].x, pad.top + plotH);
      points.forEach((pt) => ctx.lineTo(pt.x, pt.y));
      ctx.lineTo(points[points.length - 1].x, pad.top + plotH);
      ctx.closePath();
      ctx.fill();

      // Polyline
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 3.2;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.beginPath();
      points.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.stroke();

      ctx.restore();

      // Data nodes & labels
      points.forEach((pt, idx) => {
        const threshold = idx / Math.max(1, points.length - 1);
        if (progress >= threshold * 0.85) {
          ctx.fillStyle = '#0f172a';
          ctx.strokeStyle = '#facc15';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 5.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#f8fafc';
          ctx.font = '800 12px Segoe UI, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'bottom';
          ctx.fillText(`${pt.value}${pt.unit}`, pt.x, pt.y - 10);
        }

        ctx.fillStyle = '#e2e8f0';
        ctx.font = '700 11.5px Segoe UI, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillText(pt.label, pt.x, pad.top + plotH + 10);
      });
    }

    _drawPieChart(ctx, w, h, chart, progress) {
      const items = chart.data;
      const total = items.reduce((s, d) => s + d.value, 0) || 100;
      const cx = w * 0.36;
      const cy = h * 0.52;
      const radius = Math.min(w, h) * 0.34;

      let startAngle = -Math.PI / 2;
      const sweepTotal = Math.PI * 2 * progress;
      let drawnAngle = 0;

      items.forEach((item, idx) => {
        const sliceAngle = (item.value / total) * Math.PI * 2;
        const visibleSlice = Math.max(0, Math.min(sliceAngle, sweepTotal - drawnAngle));
        drawnAngle += sliceAngle;
        const color = CHART_COLORS[idx % CHART_COLORS.length];

        if (visibleSlice > 0) {
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.arc(cx, cy, radius, startAngle, startAngle + visibleSlice);
          ctx.closePath();
          ctx.fill();

          ctx.strokeStyle = '#0b1224';
          ctx.lineWidth = 2.5;
          ctx.stroke();
        }

        // Percentage inside slice when visible
        if (progress > 0.75) {
          const midAngle = startAngle + sliceAngle / 2;
          const lx = cx + Math.cos(midAngle) * (radius * 0.62);
          const ly = cy + Math.sin(midAngle) * (radius * 0.62);
          ctx.fillStyle = '#0b1224';
          ctx.font = '800 13px Segoe UI, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(`${item.value}%`, lx, ly);
        }

        startAngle += sliceAngle;
      });

      // Legend on the right
      const legX = w * 0.68;
      let legY = 74;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';

      items.forEach((item, idx) => {
        const color = CHART_COLORS[idx % CHART_COLORS.length];
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.roundRect(legX, legY - 8, 16, 16, 4);
        ctx.fill();

        ctx.fillStyle = '#f8fafc';
        ctx.font = '700 13px Segoe UI, sans-serif';
        ctx.fillText(`${item.label}`, legX + 24, legY - 1);

        ctx.fillStyle = '#94a3b8';
        ctx.font = '700 12px Segoe UI, sans-serif';
        ctx.fillText(`${item.value}%`, legX + 24, legY + 15);

        legY += 46;
      });
    }
  }

  NS.ChartSystem = ChartSystem;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { ChartSystem };
  }
})(typeof window !== 'undefined' ? window : globalThis);
