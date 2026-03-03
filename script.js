const fileInput = document.getElementById('file-input');
const originalImg = document.getElementById('original-img');
const originalPlaceholder = document.getElementById('original-placeholder');
const processedImg = document.getElementById('processed-img');
const newPlaceholder = document.getElementById('new-placeholder');
const processBtn = document.getElementById('process-btn');
const infoText = document.getElementById('info-text');
let colorCount = parseInt(document.getElementById('num-input').value, 10);
let quantized = document.getElementById('quantbutton').checked;

let uploadedImage = null; // raw Image object, usable for canvas drawing

let classifiedColors = [];
let pastColors = [];

// ── 1. Handle upload ──────────────────────────────────────────────────────────
fileInput.addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;

  const url = URL.createObjectURL(file);

  // Show original image
  originalImg.src = url;
  originalImg.hidden = false;
  originalPlaceholder.hidden = true;

  // Pre-load into an Image object for canvas use later
  uploadedImage = new Image();
  uploadedImage.src = url;
  uploadedImage.onload = () => {
    processBtn.disabled = false;
  };

  // Reset output side
  processedImg.hidden = true;
  newPlaceholder.hidden = false;
  classifiedColors = [];
  pastColors = [];
  infoText.textContent = 'hello';
});

// ── 2. Handle processing ──────────────────────────────────────────────────────
processBtn.addEventListener('click', () => {
  if (!uploadedImage) return;
  let colorCount = parseInt(document.getElementById('num-input').value, 10);

  // Draw original onto an offscreen canvas
  const canvas = document.createElement('canvas');
  canvas.width = uploadedImage.naturalWidth;
  canvas.height = uploadedImage.naturalHeight;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(uploadedImage, 0, 0);

  let imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);

  if (classifiedColors.length === 0 || classifiedColors.length !== colorCount) {
    classifiedColors = classify(imageData, colorCount);
    console.log(classifiedColors);
  }

  let newColors = Array.from({ length: colorCount }, randomNiceColor);

  for (let p = 0; p < imageData.data.length; p += 4) {
    let c = col(imageData.data[p], imageData.data[p + 1], imageData.data[p + 2]);
    let newC = newColors[match(c, classifiedColors)];
    imageData.data[p] = newC.r;
    imageData.data[p + 1] = newC.g;
    imageData.data[p + 2] = newC.b;
  }

  ctx.putImageData(imageData, 0, 0);

  // Show processed image
  const resultURL = canvas.toDataURL('image/png');
  processedImg.src = resultURL;
  processedImg.hidden = false;
  newPlaceholder.hidden = true;

  // ── YOUR DIAGNOSTIC INFO GOES HERE ────────────────────────────────────────
  pastColors.unshift('new colors: ' + newColors.map(rgbToHex).join(", "));
  if (pastColors.length > 12) {
    pastColors.pop();
  }
  infoText.textContent = pastColors.join('\n');
});


const randomColor = () => col(Math.random() * 255, Math.random() * 255, Math.random() * 255);
const randomNiceColor = () => HSVtoRGB(Math.random(), Math.random() * 0.3 + 0.7, Math.random() * 0.7 + 0.3)

function HSVtoRGB(h, s, v) {
  var r, g, b, i, f, p, q, t;
  if (arguments.length === 1) {
    s = h.s, v = h.v, h = h.h;
  }
  i = Math.floor(h * 6);
  f = h * 6 - i;
  p = v * (1 - s);
  q = v * (1 - f * s);
  t = v * (1 - (1 - f) * s);
  switch (i % 6) {
    case 0: r = v, g = t, b = p; break;
    case 1: r = q, g = v, b = p; break;
    case 2: r = p, g = v, b = t; break;
    case 3: r = p, g = q, b = v; break;
    case 4: r = t, g = p, b = v; break;
    case 5: r = v, g = p, b = q; break;
  }
  return {
    r: Math.round(r * 255),
    g: Math.round(g * 255),
    b: Math.round(b * 255)
  };
}

function componentToHex(c) {
  let hex = c.toString(16);
  return hex.length == 1 ? "0" + hex : hex;
}

function rgbToHex(c) {
  return "#" + componentToHex(c.r) + componentToHex(c.g) + componentToHex(c.b);
}

const col = (r, g, b) => ({ r, g, b });

function match(pixelColor, options) {
  let minC = 0;
  let minDist = Infinity;
  for (let c = 0; c < options.length; c++) {
    let dist = Math.pow(pixelColor.r - options[c].r, 2) +
      Math.pow(pixelColor.g - options[c].g, 2) +
      Math.pow(pixelColor.b - options[c].b, 2);
    if (dist < minDist) { minC = c; minDist = dist; }
  }

  return minC;
}

function classify(imageData, num) {
  let cols = Array.from({ length: num }, () => { let c = randomColor(); console.log(c); return c; });

  let quantized = document.getElementById('quantbutton').checked;
  let increment = 0;
  let start = 0;
  if (quantized) {
    increment = 255.0 / (num === 1 ? 1 : (num - 1));
  } else {
    increment = 255.0 / num;
    start = increment / 2;
  }
  for (let c = 0; c < num; c++) {
    cols[c] = col(increment * c + start, increment * c + start, increment * c + start);
  }

  let groupings;

  for (let i = 0; i < 10; i++) {
    groupings = Array.from({ length: num }, () => []);

    for (let p = 0; p < imageData.data.length; p += 4) {
      let minC = 0;
      let minDist = Infinity;
      for (let c = 0; c < num; c++) {
        let dist = Math.pow(imageData.data[p] - cols[c].r, 2) +
          Math.pow(imageData.data[p + 1] - cols[c].g, 2) +
          Math.pow(imageData.data[p + 2] - cols[c].b, 2);
        if (dist < minDist) { minC = c; minDist = dist; }
      }
      groupings[minC].push(col(imageData.data[p], imageData.data[p + 1], imageData.data[p + 2]));
    }

    // console.log("lengths:")
    // groupings.map((g) => console.log(g.length));

    for (let g = 0; g < num; g++) {
      let total = col(0, 0, 0);
      for (let p of groupings[g]) {
        total.r += p.r;
        total.g += p.g;
        total.b += p.b;
      }
      if (groupings[g].length === 0) {
        cols[g] = randomColor();
        continue;
      }
      cols[g] = col(
        total.r / groupings[g].length,
        total.g / groupings[g].length,
        total.b / groupings[g].length
      );
    }
  }

  console.log("lengths:")
  groupings.map((g) => console.log(g.length));
  // console.log(cols);

  for (let g of groupings) {
    if (g.length === 0) {
      console.log("\nretrying classification\n");
      return classify(imageData, num);
    }
  }
  let total = imageData.data.length / 4;
  pastColors.unshift("[debug] groupings: " + groupings.map((x) => (x.length / total * 100).toFixed(1) + "%").join(", "));
  return cols;
}
