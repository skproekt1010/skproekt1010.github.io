const STORAGE_KEY = 'house-estimate-pwa-v1';
const defaultInput = {
  houseLength: 6,
  houseWidth: 6,
  firstFloorHeight: 2.5,
  secondFloorHeight: 0,
  screwPiles: 25,
  concretePiles: 0,
  septicEnabled: false,
  electricEnabled: false,
  warmFloorEnabled: false,
  radiatorsSecondFloorEnabled: false,
};

const fields = [
  'houseLength', 'houseWidth', 'firstFloorHeight', 'secondFloorHeight',
  'screwPiles', 'concretePiles', 'septicEnabled', 'electricEnabled',
  'warmFloorEnabled', 'radiatorsSecondFloorEnabled'
];

let deferredPrompt = null;

function loadInput() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    return { ...defaultInput, ...saved };
  } catch {
    return { ...defaultInput };
  }
}

function getInput() {
  return {
    houseLength: num('houseLength'),
    houseWidth: num('houseWidth'),
    firstFloorHeight: num('firstFloorHeight'),
    secondFloorHeight: num('secondFloorHeight'),
    screwPiles: num('screwPiles'),
    concretePiles: num('concretePiles'),
    septicEnabled: checked('septicEnabled'),
    electricEnabled: checked('electricEnabled'),
    warmFloorEnabled: checked('warmFloorEnabled'),
    radiatorsSecondFloorEnabled: checked('radiatorsSecondFloorEnabled'),
  };
}

function setInput(values) {
  for (const key of fields) {
    const el = document.getElementById(key);
    if (el.type === 'checkbox') el.checked = Boolean(values[key]);
    else el.value = values[key];
  }
}

function num(id) {
  const value = parseFloat(document.getElementById(id).value);
  return Number.isFinite(value) ? value : 0;
}

function checked(id) {
  return document.getElementById(id).checked;
}

function round2(value) {
  return Math.round(value * 100) / 100;
}

function formatMoney(value) {
  return new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB', maximumFractionDigits: 0 }).format(value || 0);
}

function formatNumber(value) {
  return new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 }).format(round2(value));
}

function calculate(input) {
  const derived = {
    outsideWalls: (input.firstFloorHeight + 0.5 + input.secondFloorHeight) * ((input.houseLength + input.houseWidth) * 2) + (input.houseWidth * 2),
    roofArea: ((input.houseWidth / 2) + 1.5) * (input.houseLength + 1) * 2,
    floorArea1: input.houseLength * input.houseWidth,
    floorArea2: input.secondFloorHeight === 0 ? 0 : input.houseLength * input.houseWidth,
    wallArea1: (input.houseLength * 2 + input.houseWidth * 2) * input.firstFloorHeight,
    wallArea2: (input.houseLength * 2 + input.houseWidth * 2) * input.secondFloorHeight,
  };

  const partitions = 25;
  const perimeter = (input.houseLength + input.houseWidth) * 2;
  const items = [
    item('монтаж фундамента Винты 108', 6600, input.screwPiles),
    item('монтаж фундамента ЖБИ', 8000, input.concretePiles),
    item('Монтаж обвязки', 1000, derived.floorArea1),
    item('монтаж каркаса пола', 1300, derived.floorArea1),
    item('монтаж каркаса стен 1 этажа', 1650, perimeter * input.firstFloorHeight + 20),
    item('монтаж каркаса чердачного перекрытия', 1000, derived.floorArea1),
    item('монтаж каркаса стен 2 этажа', 1650, perimeter * input.secondFloorHeight + 20),
    item('Монтаж стропильной системы и каркаса фронтонов', 2800, derived.roofArea),
    item('Монтаж кровельного перекрытия (металочерепица)', 3600, derived.roofArea),
    item('Обшивка стен снаружи (Сайдинг ПВХ)', 2700, perimeter * (input.firstFloorHeight + input.secondFloorHeight) + input.houseWidth * 3),
    item('Подшива кровельных свесов (софит ПВХ)', 2300, input.houseLength * 2 + (input.houseWidth + 4) * 2),
    item('Монтаж входной двери и окон ПВХ с обрамлением снаружи', 5000, derived.floorArea1 + derived.floorArea2),
    item('Утепление пола и перекрытия (200 мм)', 1300, derived.floorArea1 * 2 + derived.floorArea2),
    item('Настил пола', 2300, derived.floorArea1 + derived.floorArea2),
    item('Утепление стен (150/100 мм)', 1000, perimeter * input.firstFloorHeight + perimeter * input.secondFloorHeight + input.houseWidth * 2.5),
    item('Утепление кровли (200 мм)', 1300, derived.roofArea),
    item('Монтаж и утепление перегородок (100 мм)', 1500, partitions),
    item('Обшивка стен внутри (Вагонка Штиль АБ)', 1000, (perimeter * (input.firstFloorHeight + input.secondFloorHeight) + input.houseWidth * 3) + partitions * 2 + 30),
    item('Обшивка потолков (Вагонка Штиль АБ)', 1200, derived.roofArea),
    item('Монтаж колодца и системы водоснабжения', 0, 0),
    item('Монтаж системы отопления (тёплый пол)', 5300, input.warmFloorEnabled ? derived.floorArea1 : 0),
    item('Батареи 2 этаж', 2400, input.radiatorsSecondFloorEnabled ? derived.floorArea1 : 0),
    item('Разводка электрики и установка подразетников', 3350, input.electricEnabled ? derived.floorArea1 + derived.floorArea2 : 0),
    item('Монтаж септика Евролос', 190000, input.septicEnabled ? 1 : 0),
  ];

  const totalPrice = items.reduce((sum, current) => sum + current.total, 0);
  return { derived, items, totalPrice, prepayment30: totalPrice * 0.3 };
}

function item(title, unitPrice, quantity) {
  return {
    title,
    unitPrice,
    quantity: round2(quantity),
    total: round2(unitPrice * quantity),
  };
}

function render() {
  const input = getInput();
  localStorage.setItem(STORAGE_KEY, JSON.stringify(input));
  const result = calculate(input);

  document.getElementById('totalPrice').textContent = formatMoney(result.totalPrice);
  document.getElementById('prepayment30').textContent = formatMoney(result.prepayment30);

  const derivedLabels = {
    outsideWalls: 'Площадь стен снаружи',
    roofArea: 'Площадь крыши',
    floorArea1: 'Площадь пола 1 этажа',
    floorArea2: 'Площадь пола 2 этажа',
    wallArea1: 'Площадь стен 1 этажа',
    wallArea2: 'Площадь стен 2 этажа',
  };

  const derivedEl = document.getElementById('derivedAreas');
  derivedEl.innerHTML = Object.entries(result.derived).map(([key, value]) => `
    <div class="derived-item">
      <span>${derivedLabels[key]}</span>
      <strong>${formatNumber(value)} м²</strong>
    </div>
  `).join('');

  const itemsBody = document.getElementById('itemsBody');
  itemsBody.innerHTML = result.items.map(entry => `
    <tr>
      <td>${entry.title}</td>
      <td>${formatNumber(entry.quantity)}</td>
      <td>${formatMoney(entry.unitPrice)}</td>
      <td>${formatMoney(entry.total)}</td>
    </tr>
  `).join('');
}

function attachEvents() {
  fields.forEach((key) => {
    document.getElementById(key).addEventListener('input', render);
    document.getElementById(key).addEventListener('change', render);
  });

  document.getElementById('fillSampleBtn').addEventListener('click', () => {
    setInput(defaultInput);
    render();
  });

  document.getElementById('resetBtn').addEventListener('click', () => {
    localStorage.removeItem(STORAGE_KEY);
    setInput(defaultInput);
    render();
  });

  document.getElementById('shareBtn').addEventListener('click', async () => {
    const input = getInput();
    const result = calculate(input);
    const text = [
      'Смета дома',
      `Размеры: ${input.houseLength} × ${input.houseWidth} м`,
      `Высота 1 этажа: ${input.firstFloorHeight} м`,
      `Высота 2 этажа: ${input.secondFloorHeight} м`,
      `Общая стоимость: ${formatMoney(result.totalPrice)}`,
      `Предоплата 30%: ${formatMoney(result.prepayment30)}`,
    ].join('\n');
    if (navigator.share) {
      try { await navigator.share({ title: 'Смета дома', text }); return; } catch {}
    }
    await navigator.clipboard.writeText(text);
    alert('Краткая смета скопирована в буфер обмена.');
  });

  const installBtn = document.getElementById('installBtn');
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredPrompt = event;
    installBtn.classList.remove('hidden');
  });

  installBtn.addEventListener('click', async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    deferredPrompt = null;
    installBtn.classList.add('hidden');
  });
}

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js'));
}

setInput(loadInput());
attachEvents();
render();
