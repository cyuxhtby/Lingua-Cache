import {
  LANGUAGES,
  DIACRITICS,
  CONJUGATIONS_BY_LANG,
  SENTENCES_BY_LANG,
} from './languages.js';

const shuffle = (arr) => {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};

const normalizeAnswer = (str) =>
  String(str || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');

const stripPunctuation = (str) =>
  normalizeAnswer(str).replace(/[¿?¡!.,]/g, '');

const ICONS = {
  cube: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2l8.5 5v10L12 22l-8.5-5V7L12 2z"/><path d="M12 22V12"/><path d="M20.5 7L12 12 3.5 7"/></svg>',
  hint: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18h6"/><path d="M10 22h4"/><path d="M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z"/></svg>',
  table: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18"/><path d="M9 10v10"/></svg>',
  clear: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7v6h6"/><path d="M21 17a9 9 0 0 0-15-6.7L3 13"/></svg>',
  skip: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="5 4 15 12 5 20 5 4"/><line x1="19" y1="5" x2="19" y2="19"/></svg>',
  prev: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>',
};

const iconEl = (name) => {
  const span = document.createElement('span');
  span.className = 'lc-icon';
  span.setAttribute('aria-hidden', 'true');
  span.innerHTML = ICONS[name] || '';
  return span;
};

export const createStudyApp = ({
  rootEl,
  getPrefs,
  onChangeLang,
  onChangeMode,
  getPhrasesForLang,
}) => {
  let activeView = 'build'; // 'build' | 'cards'
  let studyFilter = 'conjugate'; // 'conjugate' | 'sentences'
  let cardCategory = '';
  let cardDeck = [];
  let cardDeckKey = '';
  let cardIndex = 0;
  let cardFlipped = false;

  let stepCount = 0;
  let currentCard = null;
  let inputValue = '';
  let feedback = null;
  let showTable = false;

  const getConjList = (lang) => CONJUGATIONS_BY_LANG[lang] || [];
  const getSentenceList = (lang) => SENTENCES_BY_LANG[lang] || [];

  const nextCard = (lang) => {
    const verbs = getConjList(lang);
    const sentences = getSentenceList(lang);
    feedback = null;
    inputValue = '';
    showTable = false;

    const canConj = verbs.length > 0;
    const canSent = sentences.length > 0;

    if (!canConj && !canSent) {
      currentCard = null;
      return;
    }

    let kind = studyFilter;
    if (kind === 'conjugate' && !canConj) {
      kind = 'sentences';
    } else if (kind === 'sentences' && !canSent) {
      kind = 'conjugate';
    }

    stepCount += 1;

    if (kind === 'conjugate') {
      const verb = verbs[Math.floor(Math.random() * verbs.length)];
      const form = verb.forms[Math.floor(Math.random() * verb.forms.length)];
      currentCard = { kind: 'conjugate', verb, form };
    } else {
      const item = sentences[Math.floor(Math.random() * sentences.length)];
      const pool = shuffle([
        ...item.tokens.map((t, i) => ({ id: `t-${i}-${t}`, text: t })),
        ...(item.distractors || []).map((t, i) => ({ id: `d-${i}-${t}`, text: t })),
      ]);
      currentCard = {
        kind: 'sentences',
        item,
        pool,
        selected: [],
        showHint: false,
      };
    }
  };

  const el = (tag, attrs = {}, children = []) => {
    const node = document.createElement(tag);
    Object.entries(attrs).forEach(([k, v]) => {
      if (k === 'className') node.className = v;
      else if (k === 'textContent') node.textContent = v;
      else if (k.startsWith('on') && typeof v === 'function') {
        node.addEventListener(k.slice(2).toLowerCase(), v);
      } else if (v !== false && v != null) {
        node.setAttribute(k, v === true ? '' : String(v));
      }
    });
    children.forEach((child) => {
      if (child == null) return;
      node.appendChild(typeof child === 'string' ? document.createTextNode(child) : child);
    });
    return node;
  };

  const renderHeader = (prefs) => {
    const langSelect = el(
      'select',
      {
        className: 'lc-select',
        'aria-label': 'Language',
        onChange: (e) => {
          const nextLang = e.target.value;
          cardCategory = '';
          cardDeckKey = '';
          cardIndex = 0;
          cardFlipped = false;
          stepCount = 0;
          onChangeLang(nextLang);
          nextCard(nextLang);
          render();
        },
      },
      LANGUAGES.map((l) =>
        el('option', { value: l.id, selected: l.id === prefs.lang }, [l.label])
      )
    );

    const viewSwitch = el('div', { className: 'lc-segmented', role: 'tablist' }, [
      el(
        'button',
        {
          type: 'button',
          role: 'tab',
          'aria-selected': activeView === 'build',
          className: activeView === 'build' ? 'is-active' : '',
          onClick: () => {
            activeView = 'build';
            if (!currentCard) nextCard(prefs.lang);
            render();
          },
        },
        ['Build']
      ),
      el(
        'button',
        {
          type: 'button',
          role: 'tab',
          'aria-selected': activeView === 'cards',
          className: activeView === 'cards' ? 'is-active' : '',
          onClick: () => {
            if (activeView === 'cards' && cardDeck.length > 1) {
              cardDeck = shuffle(cardDeck);
              cardIndex = 0;
            }
            activeView = 'cards';
            cardFlipped = false;
            render();
          },
        },
        ['Cards']
      ),
    ]);

    const mode3dBtn = el(
      'button',
      {
        type: 'button',
        className: 'lc-icon-btn',
        title: '3D audio recall',
        'aria-label': 'Open 3D audio recall',
        onClick: () => onChangeMode('3d'),
      },
      [iconEl('cube')]
    );

    return el('header', { className: 'lc-header' }, [
      langSelect,
      el('div', { className: 'lc-header-right' }, [viewSwitch, mode3dBtn]),
    ]);
  };

  const renderStudy = (prefs) => {
    const verbs = getConjList(prefs.lang);
    const sentences = getSentenceList(prefs.lang);

    if (!verbs.length && !sentences.length) {
      return el('section', { className: 'lc-stage' }, [
        el('p', { className: 'lc-muted' }, ['Conjugation not available']),
      ]);
    }

    if (!currentCard) nextCard(prefs.lang);

    const filterBar = el('div', { className: 'lc-filter-row' }, [
      ...[
        { id: 'conjugate', label: 'Conjugate' },
        { id: 'sentences', label: 'Sentences' },
      ].map((mode) =>
        el(
          'button',
          {
            type: 'button',
            className: `lc-pill ${studyFilter === mode.id ? 'is-active' : ''}`,
            onClick: () => {
              studyFilter = mode.id;
              stepCount = 0;
              nextCard(prefs.lang);
              render();
            },
          },
          [mode.label]
        )
      ),
    ]);

    if (currentCard.kind === 'conjugate') {
      const { verb, form } = currentCard;
      const diacritics = DIACRITICS[prefs.lang] || [];

      const submit = () => {
        const guess = normalizeAnswer(inputValue);
        if (!guess) return;
        const correct = guess === normalizeAnswer(form.form);
        feedback = { correct, expected: form.form };
        render();
      };

      const formEl = el(
        'form',
        {
          className: 'lc-form',
          onSubmit: (e) => {
            e.preventDefault();
            if (feedback) {
              nextCard(prefs.lang);
              render();
            } else {
              submit();
            }
          },
        },
        [
          el('div', { className: 'lc-conj-box' }, [
            el('span', { className: 'lc-conj-pronoun' }, [form.pronoun.split(' ')[0]]),
            el('input', {
              type: 'text',
              className: 'lc-conj-input',
              placeholder: '...',
              'aria-label': `Conjugate ${verb.infinitive} for ${form.pronoun}`,
              value: inputValue,
              autocomplete: 'off',
              autocapitalize: 'none',
              autocorrect: 'off',
              spellcheck: 'false',
              onInput: (e) => {
                inputValue = e.target.value;
              },
            }),
          ]),
          diacritics.length
            ? el(
                'div',
                { className: 'lc-chars' },
                diacritics.map((ch) =>
                  el(
                    'button',
                    {
                      type: 'button',
                      className: 'lc-char-key',
                      onClick: () => {
                        inputValue += ch;
                        render();
                        const inp = rootEl.querySelector('.lc-conj-input');
                        if (inp) inp.focus();
                      },
                    },
                    [ch]
                  )
                )
              )
            : null,
          el('div', { className: 'lc-action-bar' }, [
            el(
              'button',
              {
                type: 'button',
                className: `lc-icon-btn ${showTable ? 'is-active' : ''}`,
                title: 'Conjugation table',
                'aria-label': 'Toggle conjugation table',
                onClick: () => {
                  showTable = !showTable;
                  render();
                },
              },
              [iconEl('table')]
            ),
            el(
              'button',
              {
                type: 'button',
                className: 'lc-icon-btn',
                title: 'Skip',
                'aria-label': 'Skip prompt',
                onClick: () => {
                  nextCard(prefs.lang);
                  render();
                },
              },
              [iconEl('skip')]
            ),
            el('button', { type: 'submit', className: 'lc-primary-btn' }, [
              feedback ? 'Continue' : 'Check',
            ]),
          ]),
        ]
      );

      const feedbackEl = feedback
        ? el('div', { className: `lc-feedback ${feedback.correct ? 'is-ok' : 'is-err'}` }, [
            el('div', { className: 'lc-feedback-title' }, [
              feedback.correct ? 'Correct' : 'Answer',
            ]),
            el('div', { className: 'lc-serif' }, [
              el('span', {}, [form.stem || '']),
              el('span', { className: 'lc-ending' }, [form.ending]),
            ]),
            el('p', { className: 'lc-muted' }, [verb.tip]),
          ])
        : null;

      const tableEl = showTable
        ? el('div', { className: 'lc-table' }, [
            el('div', { className: 'lc-table-head' }, [
              el('strong', {}, [verb.infinitive]),
              el('span', { className: 'lc-muted' }, [verb.group]),
            ]),
            ...verb.forms.map((row) =>
              el('div', { className: 'lc-table-row' }, [
                el('span', { className: 'lc-muted' }, [row.pronoun]),
                el('span', { className: 'lc-serif' }, [
                  el('span', {}, [row.stem || '']),
                  el('span', { className: 'lc-ending' }, [row.ending]),
                ]),
                el('span', { className: 'lc-muted' }, [row.english]),
              ])
            ),
          ])
        : null;

      return el('section', { className: 'lc-stage' }, [
        filterBar,
        el('div', { className: 'lc-prompt' }, [
          el('p', { className: 'lc-prompt-main' }, [form.english]),
          el('div', { className: 'lc-verb-row' }, [
            el('span', { className: 'lc-verb-chip' }, [verb.infinitive]),
          ]),
        ]),
        formEl,
        feedbackEl,
        tableEl,
      ]);
    }

    // Sentence building card
    const { item, pool, selected, showHint } = currentCard;
    const selectedIds = new Set(selected.map((t) => t.id));
    const expectedText = item.tokens.join(' ');

    const checkSentence = () => {
      if (!selected.length) return;
      const built = selected.map((t) => t.text).join(' ');
      const correct = stripPunctuation(built) === stripPunctuation(expectedText);
      feedback = { correct, expected: expectedText };
      render();
    };

    const tray = el(
      'div',
      { className: 'lc-tray' },
      selected.length
        ? selected.map((tile, idx) =>
            el(
              'button',
              {
                type: 'button',
                className: 'lc-chip is-placed',
                onClick: () => {
                  selected.splice(idx, 1);
                  feedback = null;
                  render();
                },
              },
              [tile.text]
            )
          )
        : [el('span', { className: 'lc-muted' }, ['Tap words below'])]
    );

    const bank = el(
      'div',
      { className: 'lc-chip-bank' },
      pool.map((tile) => {
        const used = selectedIds.has(tile.id);
        return el(
          'button',
          {
            type: 'button',
            className: `lc-chip ${used ? 'is-used' : ''}`,
            disabled: used,
            onClick: () => {
              selected.push(tile);
              feedback = null;
              render();
            },
          },
          [tile.text]
        );
      })
    );

    const feedbackEl = feedback
      ? el('div', { className: `lc-feedback ${feedback.correct ? 'is-ok' : 'is-err'}` }, [
          el('div', { className: 'lc-feedback-title' }, [
            feedback.correct ? 'Correct' : 'Answer',
          ]),
          el('div', { className: 'lc-serif' }, [feedback.expected]),
          el('p', { className: 'lc-muted' }, [item.note]),
        ])
      : null;

    return el('section', { className: 'lc-stage' }, [
      filterBar,
      el('div', { className: 'lc-prompt' }, [
        el('p', { className: 'lc-prompt-main' }, [item.english]),
        showHint ? el('p', { className: 'lc-hint-box' }, [item.hint]) : null,
      ]),
      tray,
      bank,
      el('div', { className: 'lc-action-bar' }, [
        el(
          'button',
          {
            type: 'button',
            className: `lc-icon-btn ${showHint ? 'is-active' : ''}`,
            title: 'Hint',
            'aria-label': 'Toggle hint',
            onClick: () => {
              currentCard.showHint = !currentCard.showHint;
              render();
            },
          },
          [iconEl('hint')]
        ),
        selected.length && !feedback
          ? el(
              'button',
              {
                type: 'button',
                className: 'lc-icon-btn',
                title: 'Clear',
                'aria-label': 'Clear sentence',
                onClick: () => {
                  currentCard.selected = [];
                  feedback = null;
                  render();
                },
              },
              [iconEl('clear')]
            )
          : null,
        el(
          'button',
          {
            type: 'button',
            className: 'lc-icon-btn',
            title: 'Skip',
            'aria-label': 'Skip sentence',
            onClick: () => {
              nextCard(prefs.lang);
              render();
            },
          },
          [iconEl('skip')]
        ),
        el(
          'button',
          {
            type: 'button',
            className: 'lc-primary-btn',
            disabled: !feedback && !selected.length,
            onClick: () => {
              if (feedback) {
                nextCard(prefs.lang);
                render();
              } else {
                checkSentence();
              }
            },
          },
          [feedback ? 'Continue' : 'Check']
        ),
      ]),
      feedbackEl,
    ]);
  };

  const ensureCardDeck = (prefs) => {
    const allItems = getPhrasesForLang(prefs.lang);
    const categories = [...new Set(allItems.map((i) => (i.category || 'custom').toLowerCase()))];
    if (!cardCategory || !categories.includes(cardCategory)) {
      cardCategory = categories[0] || '';
    }
    const key = `${prefs.lang}:${cardCategory}:${allItems.length}`;
    if (cardDeckKey !== key) {
      cardDeck = allItems.filter(
        (i) => (i.category || 'custom').toLowerCase() === cardCategory
      );
      cardDeckKey = key;
      cardIndex = 0;
      cardFlipped = false;
    }
    return { categories, deck: cardDeck };
  };

  const renderCards = (prefs) => {
    const { categories, deck } = ensureCardDeck(prefs);

    const filterRow = el(
      'div',
      { className: 'lc-filter-row' },
      categories.map((cat) =>
        el(
          'button',
          {
            type: 'button',
            className: `lc-pill ${cardCategory === cat ? 'is-active' : ''}`,
            onClick: () => {
              if (cardCategory === cat && cardDeck.length > 1) {
                cardDeck = shuffle(cardDeck);
                cardIndex = 0;
                cardFlipped = false;
              } else {
                cardCategory = cat;
                cardDeckKey = '';
              }
              render();
            },
          },
          [cat]
        )
      )
    );

    if (!deck.length) {
      return el('section', { className: 'lc-stage' }, [
        filterRow,
        el('p', { className: 'lc-muted' }, ['No cards in this category.']),
      ]);
    }

    const safeIdx = ((cardIndex % deck.length) + deck.length) % deck.length;
    const entry = deck[safeIdx];

    const flipCard = el(
      'button',
      {
        type: 'button',
        className: `lc-flip-scene ${cardFlipped ? 'is-flipped' : ''}`,
        'aria-label': cardFlipped ? entry.sub : entry.main,
        onClick: () => {
          cardFlipped = !cardFlipped;
          const scene = rootEl.querySelector('.lc-flip-scene');
          if (scene) {
            scene.classList.toggle('is-flipped', cardFlipped);
            scene.setAttribute('aria-label', cardFlipped ? entry.sub : entry.main);
          }
        },
      },
      [
        el('div', { className: 'lc-flip-card' }, [
          el('div', { className: 'lc-flip-face lc-flip-front' }, [
            el('div', { className: 'lc-card-text', lang: prefs.lang }, [entry.main]),
          ]),
          el('div', { className: 'lc-flip-face lc-flip-back' }, [
            el('div', { className: 'lc-card-text', lang: 'en' }, [entry.sub]),
            entry.note ? el('p', { className: 'lc-card-note' }, [entry.note]) : null,
          ]),
        ]),
      ]
    );

    const controls = el('div', { className: 'lc-action-bar' }, [
      el(
        'button',
        {
          type: 'button',
          className: 'lc-icon-btn',
          title: 'Previous',
          'aria-label': 'Previous card',
          onClick: () => {
            cardIndex = safeIdx - 1;
            cardFlipped = false;
            render();
          },
        },
        [iconEl('prev')]
      ),
      el(
        'button',
        {
          type: 'button',
          className: 'lc-primary-btn',
          onClick: () => {
            cardIndex = safeIdx + 1;
            cardFlipped = false;
            render();
          },
        },
        [`Next (${safeIdx + 1}/${deck.length})`]
      ),
    ]);

    return el('section', { className: 'lc-stage' }, [filterRow, flipCard, controls]);
  };

  const render = () => {
    const prefs = getPrefs();
    rootEl.innerHTML = '';
    rootEl.appendChild(renderHeader(prefs));

    const main = el('main', { className: 'lc-main' });
    if (activeView === 'cards') main.appendChild(renderCards(prefs));
    else main.appendChild(renderStudy(prefs));

    rootEl.appendChild(main);
  };

  return {
    render,
    refresh: () => render(),
  };
};
