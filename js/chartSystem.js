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
      this.hitRegions = [];
      this.hoveredItem = null;

      if (this.canvas) {
        this._bindHover();
      }
    }

    _bindHover() {
      this.canvas.addEventListener('mousemove', (e) => {
        if (!this.currentChart || this.animProgress < 0.95) return;
        const rect = this.canvas.getBoundingClientRect();
        const scaleX = this.canvas.width / rect.width;
        const scaleY = this.canvas.height / rect.height;
        const mx = (e.clientX - rect.left) * scaleX;
        const my = (e.clientY - rect.top) * scaleY;

        let match = null;
        for (let i = 0; i < this.hitRegions.length; i += 1) {
          const r = this.hitRegions[i];
          if (r.kind === 'rect') {
            if (mx >= r.x && mx <= r.x + r.w && my >= r.y && my <= r.y + r.h) {
              match = r;
              break;
            }
          } else if (r.kind === 'circle') {
            if (Math.hypot(mx - r.cx, my - r.cy) <= r.r) {
              match = r;
              break;
            }
          } else if (r.kind === 'wedge') {
            const dx = mx - r.cx;
            const dy = my - r.cy;
            const dist = Math.hypot(dx, dy);
            if (dist <= r.outerR && dist >= r.innerR) {
              let angle = Math.atan2(dy, dx);
              if (angle < -Math.PI / 2) angle += Math.PI * 2;
              if (angle >= r.start && angle <= r.end) {
                match = r;
                break;
              }
            }
          }
        }

        if (match !== this.hoveredItem) {
          this.hoveredItem = match;
          this.canvas.style.cursor = match ? 'pointer' : 'default';
          this._draw(1);
        }
      });

      this.canvas.addEventListener('mouseleave', () => {
        if (this.hoveredItem) {
          this.hoveredItem = null;
          this.canvas.style.cursor = 'default';
          this._draw(1);
        }
      });
    }

    render(chartConfig, animate = true) {
      this.currentChart = chartConfig;
      this.hoveredItem = null;
      this.hitRegions = [];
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
        this.animProgress = 1 - Math.pow(1 - t, 3);
        this._draw(this.animProgress);
        if (t < 1) {
          this.animFrameId = requestAnimationFrame(step);
        }
      };
      this.animFrameId = requestAnimationFrame(step);
    }

    buildTableHTML(chart) {
      if (!chart || !chart.data) return '';
      if (chart.type === 'groupedBar' || chart.type === 'multiLine') {
        const cols = chart.series || ['Series 1', 'Series 2'];
        return `
          <table class="data-table">
            <thead>
              <tr><th>Category</th>${cols.map((c) => `<th>${c}</th>`).join('')}</tr>
            </thead>
            <tbody>
              ${chart.data
                .map(
                  (row) =>
                    `<tr><td>${row.label}</td>${row.values.map((v) => `<td>${v}</td>`).join('')}</tr>`
                )
                .join('')}
            </tbody>
          </table>
        `;
      }
      const isPercent = chart.type === 'pie' || chart.type === 'donut';
      const unit = isPercent ? '%' : chart.unit ? ` ${chart.unit}` : '';
      return `
        <table class="data-table">
          <thead>
            <tr><th>Category</th><th>${chart.yAxisLabel || chart.xAxisLabel || 'Value'}</th></tr>
          </thead>
          <tbody>
            ${chart.data
              .map((row) => `<tr><td>${row.label}</td><td>${row.value}${unit}</td></tr>`)
              .join('')}
          </tbody>
        </table>
      `;
    }

    _draw(progress) {
      const ctx = this.ctx;
      const chart = this.currentChart;
      if (!ctx || !chart) return;

      const w = this.canvas.width;
      const h = this.canvas.height;
      this.hitRegions = [];
      ctx.clearRect(0, 0, w, h);

      ctx.fillStyle = '#0b1224';
      ctx.fillRect(0, 0, w, h);

      if (chart.type === 'bar') {
        this._drawBarChart(ctx, w, h, chart, progress);
      } else if (chart.type === 'horizontalBar') {
        this._drawHorizontalBarChart(ctx, w, h, chart, progress);
      } else if (chart.type === 'groupedBar') {
        this._drawGroupedBarChart(ctx, w, h, chart, progress);
      } else if (chart.type === 'line') {
        this._drawLineChart(ctx, w, h, chart, progress);
      } else if (chart.type === 'multiLine') {
        this._drawMultiLineChart(ctx, w, h, chart, progress);
      } else if (chart.type === 'pie' || chart.type === 'donut') {
        this._drawPieChart(ctx, w, h, chart, progress, chart.type === 'donut');
      }

      if (this.hoveredItem && progress >= 0.98) {
        this._drawTooltip(ctx, w, this.hoveredItem);
      }
    }

    _drawTooltip(ctx, canvasW, item) {
      const text = `${item.label}: ${item.valueText}`;
      ctx.save();
      ctx.font = '800 12px Segoe UI, sans-serif';
      const tw = ctx.measureText(text).width + 18;
      const th = 26;
      const tx = Math.max(8, Math.min(canvasW - tw - 8, item.tipX - tw / 2));
      const ty = Math.max(8, item.tipY - th - 10);

      ctx.fillStyle = 'rgba(15, 23, 42, 0.96)';
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(tx, ty, tw, th, 7);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#fef08a';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, tx + tw / 2, ty + th / 2 + 0.5);
      ctx.restore();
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
      if (rawMax <= 100) return Math.ceil(rawMax / 20) * 20;
      return Math.ceil(rawMax / 50) * 50;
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
        const isHover = this.hoveredItem && this.hoveredItem.id === `b_${idx}`;

        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.roundRect(bx, by, barW, Math.max(0, bh), [6, 6, 0, 0]);
        ctx.fill();

        if (isHover) {
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2.5;
          ctx.stroke();
        }

        ctx.fillStyle = '#f8fafc';
        ctx.font = '800 13px Segoe UI, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillText(String(item.value), bx + barW / 2, by - 5);

        ctx.fillStyle = '#e2e8f0';
        ctx.font = '700 12px Segoe UI, sans-serif';
        ctx.textBaseline = 'top';
        ctx.fillText(item.label, bx + barW / 2, pad.top + plotH + 10);

        this.hitRegions.push({
          id: `b_${idx}`,
          kind: 'rect',
          x: bx,
          y: by,
          w: barW,
          h: Math.max(12, bh),
          label: item.label,
          valueText: String(item.value),
          tipX: bx + barW / 2,
          tipY: by,
        });
      });
    }

    _drawHorizontalBarChart(ctx, w, h, chart, progress) {
      const pad = { top: 24, right: 44, bottom: 38, left: 82 };
      const plotW = w - pad.left - pad.right;
      const plotH = h - pad.top - pad.bottom;
      const items = chart.data;
      const maxVal = this._niceMax(items.map((d) => d.value));

      // Vertical gridlines
      const steps = 4;
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.18)';
      ctx.fillStyle = '#94a3b8';
      ctx.font = '600 11px Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      for (let i = 0; i <= steps; i += 1) {
        const x = pad.left + (i / steps) * plotW;
        const val = Math.round((i / steps) * maxVal);
        ctx.beginPath();
        ctx.moveTo(x, pad.top);
        ctx.lineTo(x, pad.top + plotH);
        ctx.stroke();
        ctx.fillText(String(val), x, pad.top + plotH + 8);
      }

      if (chart.xAxisLabel) {
        ctx.fillStyle = '#cbd5e1';
        ctx.font = '700 11px Segoe UI, sans-serif';
        ctx.fillText(chart.xAxisLabel, pad.left + plotW / 2, pad.top + plotH + 22);
      }

      ctx.strokeStyle = 'rgba(203, 213, 225, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(pad.left, pad.top);
      ctx.lineTo(pad.left, pad.top + plotH);
      ctx.lineTo(pad.left + plotW, pad.top + plotH);
      ctx.stroke();

      const slotH = plotH / items.length;
      const barH = Math.min(34, slotH * 0.58);

      items.forEach((item, idx) => {
        const by = pad.top + idx * slotH + (slotH - barH) / 2;
        const bw = (item.value / maxVal) * plotW * progress;
        const color = CHART_COLORS[idx % CHART_COLORS.length];
        const isHover = this.hoveredItem && this.hoveredItem.id === `hb_${idx}`;

        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.roundRect(pad.left, by, Math.max(0, bw), barH, [0, 6, 6, 0]);
        ctx.fill();

        if (isHover) {
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2.5;
          ctx.stroke();
        }

        // Category label left
        ctx.fillStyle = '#e2e8f0';
        ctx.font = '700 12px Segoe UI, sans-serif';
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        ctx.fillText(item.label, pad.left - 10, by + barH / 2);

        // Value label right
        ctx.fillStyle = '#f8fafc';
        ctx.font = '800 12.5px Segoe UI, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(String(item.value), pad.left + bw + 8, by + barH / 2);

        this.hitRegions.push({
          id: `hb_${idx}`,
          kind: 'rect',
          x: pad.left,
          y: by,
          w: Math.max(12, bw),
          h: barH,
          label: item.label,
          valueText: String(item.value),
          tipX: pad.left + bw / 2,
          tipY: by,
        });
      });
    }

    _drawGroupedBarChart(ctx, w, h, chart, progress) {
      const pad = { top: 38, right: 20, bottom: 44, left: 52 };
      const plotW = w - pad.left - pad.right;
      const plotH = h - pad.top - pad.bottom;
      const groups = chart.data;
      const series = chart.series;
      const allValues = [];
      groups.forEach((g) => g.values.forEach((v) => allValues.push(v)));
      const maxVal = this._niceMax(allValues);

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
          const isHover = this.hoveredItem && this.hoveredItem.id === `gb_${gIdx}_${sIdx}`;

          ctx.fillStyle = CHART_COLORS[sIdx % CHART_COLORS.length];
          ctx.beginPath();
          ctx.roundRect(bx, by, barW, Math.max(0, bh), [5, 5, 0, 0]);
          ctx.fill();

          if (isHover) {
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 2.5;
            ctx.stroke();
          }

          ctx.fillStyle = '#f8fafc';
          ctx.font = '800 12px Segoe UI, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'bottom';
          ctx.fillText(String(val), bx + barW / 2, by - 4);

          this.hitRegions.push({
            id: `gb_${gIdx}_${sIdx}`,
            kind: 'rect',
            x: bx,
            y: by,
            w: barW,
            h: Math.max(12, bh),
            label: `${group.label} (${series[sIdx]})`,
            valueText: String(val),
            tipX: bx + barW / 2,
            tipY: by,
          });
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

      ctx.save();
      ctx.beginPath();
      ctx.rect(pad.left - 12, 0, (plotW + 24) * progress, h);
      ctx.clip();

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

      points.forEach((pt, idx) => {
        const threshold = idx / Math.max(1, points.length - 1);
        const isHover = this.hoveredItem && this.hoveredItem.id === `pt_${idx}`;

        if (progress >= threshold * 0.85) {
          ctx.fillStyle = isHover ? '#facc15' : '#0f172a';
          ctx.strokeStyle = isHover ? '#ffffff' : '#facc15';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, isHover ? 7 : 5.5, 0, Math.PI * 2);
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

        this.hitRegions.push({
          id: `pt_${idx}`,
          kind: 'circle',
          cx: pt.x,
          cy: pt.y,
          r: 15,
          label: pt.label,
          valueText: `${pt.value}${pt.unit}`,
          tipX: pt.x,
          tipY: pt.y - 8,
        });
      });
    }

    _drawMultiLineChart(ctx, w, h, chart, progress) {
      const pad = { top: 38, right: 28, bottom: 44, left: 54 };
      const plotW = w - pad.left - pad.right;
      const plotH = h - pad.top - pad.bottom;
      const items = chart.data;
      const series = chart.series || ['Series A', 'Series B'];
      const allVals = [];
      items.forEach((d) => d.values.forEach((v) => allVals.push(v)));
      const maxVal = this._niceMax(allVals);

      // Legend
      let legX = pad.left;
      series.forEach((name, sIdx) => {
        ctx.fillStyle = CHART_COLORS[sIdx % CHART_COLORS.length];
        ctx.fillRect(legX, 11, 16, 4);
        ctx.beginPath();
        ctx.arc(legX + 8, 13, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f8fafc';
        ctx.font = '700 12px Segoe UI, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(name, legX + 22, 13);
        legX += 118;
      });

      this._drawAxes(ctx, pad, plotW, plotH, maxVal, chart.yAxisLabel);

      // Draw each series line
      series.forEach((sName, sIdx) => {
        const color = CHART_COLORS[sIdx % CHART_COLORS.length];
        const pts = items.map((item, idx) => ({
          x: pad.left + (idx / Math.max(1, items.length - 1)) * plotW,
          y: pad.top + plotH - (item.values[sIdx] / maxVal) * plotH,
          val: item.values[sIdx],
          label: item.label,
        }));

        ctx.save();
        ctx.beginPath();
        ctx.rect(pad.left - 12, 0, (plotW + 24) * progress, h);
        ctx.clip();

        ctx.strokeStyle = color;
        ctx.lineWidth = 3;
        ctx.lineJoin = 'round';
        ctx.beginPath();
        pts.forEach((pt, idx) => {
          if (idx === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        });
        ctx.stroke();
        ctx.restore();

        pts.forEach((pt, idx) => {
          const threshold = idx / Math.max(1, pts.length - 1);
          const isHover = this.hoveredItem && this.hoveredItem.id === `ml_${sIdx}_${idx}`;
          if (progress >= threshold * 0.85) {
            ctx.fillStyle = isHover ? '#ffffff' : '#0f172a';
            ctx.strokeStyle = color;
            ctx.lineWidth = 2.8;
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, isHover ? 6.5 : 5, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            const offsetY = sIdx === 0 ? -9 : 14;
            ctx.fillStyle = color;
            ctx.font = '800 11.5px Segoe UI, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = sIdx === 0 ? 'bottom' : 'top';
            ctx.fillText(String(pt.val), pt.x, pt.y + offsetY * 0.6);
          }

          if (sIdx === 0) {
            ctx.fillStyle = '#e2e8f0';
            ctx.font = '700 11.5px Segoe UI, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'top';
            ctx.fillText(pt.label, pt.x, pad.top + plotH + 10);
          }

          this.hitRegions.push({
            id: `ml_${sIdx}_${idx}`,
            kind: 'circle',
            cx: pt.x,
            cy: pt.y,
            r: 14,
            label: `${pt.label} (${sName})`,
            valueText: String(pt.val),
            tipX: pt.x,
            tipY: pt.y - 6,
          });
        });
      });
    }

    _drawPieChart(ctx, w, h, chart, progress, isDonut = false) {
      const items = chart.data;
      const total = items.reduce((s, d) => s + d.value, 0) || 100;
      const cx = w * 0.36;
      const cy = h * 0.52;
      const radius = Math.min(w, h) * 0.34;
      const innerR = isDonut ? radius * 0.48 : 0;

      let startAngle = -Math.PI / 2;
      const sweepTotal = Math.PI * 2 * progress;
      let drawnAngle = 0;

      items.forEach((item, idx) => {
        const sliceAngle = (item.value / total) * Math.PI * 2;
        const visibleSlice = Math.max(0, Math.min(sliceAngle, sweepTotal - drawnAngle));
        drawnAngle += sliceAngle;
        const color = CHART_COLORS[idx % CHART_COLORS.length];
        const isHover = this.hoveredItem && this.hoveredItem.id === `pie_${idx}`;

        if (visibleSlice > 0) {
          ctx.fillStyle = color;
          ctx.beginPath();
          if (isDonut) {
            ctx.arc(cx, cy, radius, startAngle, startAngle + visibleSlice);
            ctx.arc(cx, cy, innerR, startAngle + visibleSlice, startAngle, true);
          } else {
            ctx.moveTo(cx, cy);
            ctx.arc(cx, cy, radius, startAngle, startAngle + visibleSlice);
          }
          ctx.closePath();
          ctx.fill();

          ctx.strokeStyle = isHover ? '#ffffff' : '#0b1224';
          ctx.lineWidth = isHover ? 3 : 2.5;
          ctx.stroke();
        }

        if (progress > 0.75) {
          const midAngle = startAngle + sliceAngle / 2;
          const labelR = isDonut ? radius * 0.74 : radius * 0.62;
          const lx = cx + Math.cos(midAngle) * labelR;
          const ly = cy + Math.sin(midAngle) * labelR;
          ctx.fillStyle = '#0b1224';
          ctx.font = '800 12.5px Segoe UI, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(`${item.value}%`, lx, ly);
        }

        this.hitRegions.push({
          id: `pie_${idx}`,
          kind: 'wedge',
          cx,
          cy,
          innerR,
          outerR: radius,
          start: startAngle,
          end: startAngle + sliceAngle,
          label: item.label,
          valueText: `${item.value}%`,
          tipX: cx + Math.cos(startAngle + sliceAngle / 2) * (radius * 0.7),
          tipY: cy + Math.sin(startAngle + sliceAngle / 2) * (radius * 0.7),
        });

        startAngle += sliceAngle;
      });

      if (isDonut) {
        ctx.fillStyle = '#f8fafc';
        ctx.font = '800 12px Segoe UI, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('100%', cx, cy - 6);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '700 10px Segoe UI, sans-serif';
        ctx.fillText('TOTAL', cx, cy + 9);
      }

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
