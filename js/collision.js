(function (root) {
  'use strict';

  const NS = (root.DataDetective = root.DataDetective || {});

  function rectsOverlap(a, b) {
    return (
      a.x < b.x + b.w &&
      a.x + a.w > b.x &&
      a.y < b.y + b.h &&
      a.y + a.h > b.y
    );
  }

  function circleIntersectsRect(cx, cy, radius, rect) {
    const closestX = Math.max(rect.x, Math.min(cx, rect.x + rect.w));
    const closestY = Math.max(rect.y, Math.min(cy, rect.y + rect.h));
    const dx = cx - closestX;
    const dy = cy - closestY;
    return dx * dx + dy * dy < radius * radius;
  }

  function distanceBetween(x1, y1, x2, y2) {
    return Math.hypot(x2 - x1, y2 - y1);
  }

  function clampToBounds(rect, bounds) {
    if (rect.x < bounds.x) rect.x = bounds.x;
    if (rect.y < bounds.y) rect.y = bounds.y;
    if (rect.x + rect.w > bounds.x + bounds.w) rect.x = bounds.x + bounds.w - rect.w;
    if (rect.y + rect.h > bounds.y + bounds.h) rect.y = bounds.y + bounds.h - rect.h;
  }

  /**
   * Resolves player movement against solid obstacles and room boundaries
   * with separate X/Y axis sweeps for smooth wall sliding.
   */
  function resolveEntityMovement(entity, dx, dy, obstacles, bounds) {
    const box = { x: entity.x, y: entity.y, w: entity.w, h: entity.h };

    // Horizontal axis
    box.x += dx;
    clampToBounds(box, bounds);
    for (let i = 0; i < obstacles.length; i += 1) {
      const obs = obstacles[i];
      if (obs.solid === false) continue;
      if (rectsOverlap(box, obs)) {
        if (dx > 0) {
          box.x = obs.x - box.w;
        } else if (dx < 0) {
          box.x = obs.x + obs.w;
        }
      }
    }

    // Vertical axis
    box.y += dy;
    clampToBounds(box, bounds);
    for (let i = 0; i < obstacles.length; i += 1) {
      const obs = obstacles[i];
      if (obs.solid === false) continue;
      if (rectsOverlap(box, obs)) {
        if (dy > 0) {
          box.y = obs.y - box.h;
        } else if (dy < 0) {
          box.y = obs.y + obs.h;
        }
      }
    }

    entity.x = box.x;
    entity.y = box.y;
  }

  function findNearestInteractable(player, interactables, maxDistance = 58) {
    const px = player.x + player.w / 2;
    const py = player.y + player.h / 2;
    let best = null;
    let bestDist = Infinity;

    for (let i = 0; i < interactables.length; i += 1) {
      const item = interactables[i];
      if (!item.visible || item.collected) continue;
      const ix = item.x + (item.w || 0) / 2;
      const iy = item.y + (item.h || 0) / 2;
      const dist = distanceBetween(px, py, ix, iy);
      if (dist <= (item.interactRadius || maxDistance) && dist < bestDist) {
        best = item;
        bestDist = dist;
      }
    }

    return best;
  }

  NS.Collision = {
    rectsOverlap,
    circleIntersectsRect,
    distanceBetween,
    resolveEntityMovement,
    findNearestInteractable,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = NS.Collision;
  }
})(typeof window !== 'undefined' ? window : globalThis);
