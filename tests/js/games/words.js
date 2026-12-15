/* ترتيب الكلمات — كلمات الجملة مبعثرة في بطاقات باهتة، يرتّبها الطالب بالسحب أو الضغط (wordRow في tests-common.js).
   كل كلمة تقف في مكانها الصحيح تأخذ لونها الحقيقي وتُقفل فورًا، وحين تكتمل الجملة تُحسب النقطة. */
'use strict';

const wordsOf = it => it.text.trim().split(/\s+/);

Play.register({
  settings: ['timer'],
  label: it => it.hint || wordsOf(it).slice(0, 3).join(' ') + '…',
  answer: it => it.text,
  round(it) {
    const words = wordsOf(it);
    Play.head(it.hint || '');
    const wr = wordRow(words, {
      color: i => CHIP_COLORS[i % CHIP_COLORS.length],
      canMove: () => !Play.roundDone,
      onCheck(placed, total, silent, gained) {
        if (!silent && gained > 0 && placed < total) FX.play('good');
        if (placed !== total) return;
        Play.good(wr.row);
        Play.finish(1, { delay: 1800 });
      },
    });
    Play.board.appendChild(wr.row);
    wr.check('init');
  },
});
