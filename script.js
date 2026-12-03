(function () {
  var stage = document.querySelector('.map-stage');
  var panel = document.querySelector('.plugin-panel');
  var panelImage = panel.querySelector('img');
  var canvas = document.querySelector('.wire-canvas');
  var context = canvas.getContext('2d');
  var notes = Array.prototype.slice.call(document.querySelectorAll('.note'));
  var orderedNotes = notes.slice().sort(function (first, second) {
    return Number(first.dataset.rowTop) - Number(second.dataset.rowTop);
  });
  var singleSidedLayout = window.matchMedia('(max-width: 1100px)');
  var activeNote = null;
  var frame = null;

  function wireColor(note) {
    return getComputedStyle(note).getPropertyValue('--wire').trim() || '#bd6f91';
  }

  function highlightedWireColor(color) {
    var match = /^#([0-9a-f]{6})$/i.exec(color);
    if (!match) return color;

    var value = Number.parseInt(match[1], 16);
    var source = [value >> 16, value >> 8 & 255, value & 255];
    var highlight = [220, 224, 227];
    var amount = .36;
    var mixed = source.map(function (channel, index) {
      return Math.round(channel + (highlight[index] - channel) * amount);
    });
    return 'rgb(' + mixed.join(', ') + ')';
  }

  function geometryFor(note, stageRect, panelRect, imageRect) {
    var noteRect = note.getBoundingClientRect();
    var headerRect = note.querySelector('b').getBoundingClientRect();
    var noteCenter = noteRect.left + noteRect.width / 2;
    var panelCenter = panelRect.left + panelRect.width / 2;
    var fromLeft = noteCenter < panelCenter;
    var mapScale = imageRect.height / panelImage.naturalHeight;
    var rowTop = Number(note.dataset.rowTop) * mapScale;
    var rowHeight = Number(note.dataset.rowHeight) * mapScale;
    var imageTop = imageRect.top - stageRect.top;
    return {
      startX: (fromLeft ? noteRect.right : noteRect.left) - stageRect.left,
      startY: headerRect.top - stageRect.top + headerRect.height / 2,
      endX: (fromLeft ? panelRect.left : panelRect.right) - stageRect.left,
      endY: imageTop + rowTop + rowHeight / 2,
      rowTop: imageTop + rowTop,
      rowHeight: rowHeight,
      direction: fromLeft ? 1 : -1
    };
  }

  function layoutNotes() {
    var oneSide = singleSidedLayout.matches;
    var panelTop = panel.offsetTop;
    var columnBottom = { left: panelTop - 14, right: panelTop - 14 };

    orderedNotes.forEach(function (note) {
      var side = !oneSide && note.classList.contains('left') ? 'left' : 'right';
      var labelTop = panelTop + (oneSide ? 0 : parseFloat(note.style.getPropertyValue('--label-y')));
      var top = Math.max(labelTop, columnBottom[side] + 14);
      note.style.top = top + 'px';
      columnBottom[side] = top + note.offsetHeight;
    });

    var panelBottom = panelTop + panel.offsetHeight;
    stage.style.height = Math.max(panelBottom + 120, columnBottom.left + 60, columnBottom.right + 60) + 'px';
  }

  function drawWire(note, stageRect, panelRect, imageRect, active) {
    var wire = geometryFor(note, stageRect, panelRect, imageRect);
    var reach = Math.abs(wire.endX - wire.startX);
    var bend = reach * .58;
    var color = wireColor(note);
    var strokeColor = active ? highlightedWireColor(color) : color;

    context.save();
    context.beginPath();
    context.moveTo(wire.startX, wire.startY);
    context.bezierCurveTo(
      wire.startX + wire.direction * bend,
      wire.startY,
      wire.endX - wire.direction * bend,
      wire.endY,
      wire.endX,
      wire.endY
    );
    context.strokeStyle = strokeColor;
    context.globalAlpha = active ? .98 : .52;
    context.lineWidth = active ? 2.15 : 1.25;
    context.lineCap = 'round';
    context.stroke();
    context.restore();

    context.save();
    context.beginPath();
    context.moveTo(wire.endX, wire.rowTop);
    context.lineTo(wire.endX, wire.rowTop + wire.rowHeight);
    context.strokeStyle = strokeColor;
    context.globalAlpha = active ? 1 : .72;
    context.lineWidth = active ? 4 : 2.75;
    context.lineCap = 'butt';
    context.stroke();
    context.restore();
  }

  function draw() {
    frame = null;
    layoutNotes();
    var stageRect = stage.getBoundingClientRect();
    var panelRect = panel.getBoundingClientRect();
    var imageRect = panelImage.getBoundingClientRect();
    if (!panelImage.naturalHeight) return;
    var ratio = Math.max(1, window.devicePixelRatio || 1);
    var width = Math.round(stageRect.width);
    var height = Math.round(stageRect.height);

    if (canvas.width !== Math.round(width * ratio)
      || canvas.height !== Math.round(height * ratio)) {
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
    }
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, width, height);

    notes.forEach(function (note) {
      if (note !== activeNote) {
        drawWire(note, stageRect, panelRect, imageRect, false);
      }
    });
    if (activeNote) {
      drawWire(activeNote, stageRect, panelRect, imageRect, true);
    }
  }

  function scheduleDraw() {
    if (frame !== null) cancelAnimationFrame(frame);
    frame = requestAnimationFrame(draw);
  }

  function activate(note) {
    activeNote = note;
    notes.forEach(function (item) {
      item.classList.toggle('active', item === note);
    });
    scheduleDraw();
  }

  function clearActive() {
    activeNote = null;
    notes.forEach(function (item) { item.classList.remove('active'); });
    scheduleDraw();
  }

  notes.forEach(function (note) {
    note.addEventListener('mouseenter', function () { activate(note); });
    note.addEventListener('mouseleave', clearActive);
    note.addEventListener('focus', function () { activate(note); });
    note.addEventListener('blur', clearActive);
    note.addEventListener('click', function () { activate(note); });
  });

  window.addEventListener('resize', scheduleDraw, { passive: true });
  window.addEventListener('load', scheduleDraw);
  if (singleSidedLayout.addEventListener) {
    singleSidedLayout.addEventListener('change', scheduleDraw);
  }
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(scheduleDraw);
  } else {
    scheduleDraw();
  }
}());
