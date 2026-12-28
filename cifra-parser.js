(function (global) {
  'use strict';

  function escHtml(s) {
    return String(s || '').replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }

  function formatarCifraCore(txt) {
    var notaBase = '(?:[A-G]|H|Dó|Ré|Mi|Fá|Lá|Do|Re|Fa|Sol|La|Si|(?:b|#)?(?:VII|VI|V|IV|III|II|I|vii|vi|v|iv|iii|ii|i)|(?:b|#)?[1-7])';
    var acidente = '(?:𝄪|𝄫|##|bb|♯|♭|#|b|x)?';
    var qualidade = '(?:maj|M|min|m|dim|aug|sus|add|no|alt|º|°|o|ø|Ø|\\+|Δ|7M|M7|m7b5|h7|h)?';
    var extensao = '(?:13|11|9|7|6|5|4|2)?';
    var itemParen = '(?:[b#♯♭𝄪𝄫+\\/-]?\\d{1,2}[+-]?|[b#♯♭𝄪𝄫]+|alt|sus[24]?|add\\d+|maj\\d*|dim|aug|ø|°|º)';
    var sufixoParen = '(?:\\(' + itemParen + '(?:\\s*[,\\/]\\s*' + itemParen + ')*\\)|\\(' + itemParen + '(?:\\s*[,\\/]\\s*' + itemParen + ')*$)?';
    var alteracao = '(?:[b#♯♭+-]?(?:13|11|9|7|6|5|4|2)[+-]?|alt|6\\/9|7\\/9|7\\/11)';
    var baixo = '(?:\\/' + notaBase + acidente + sufixoParen + '|\\/\\d{1,2})?';
    var poliacorde = '(?:\\|(?:[A-G]|H|Dó|Ré|Mi|Fá|Lá|Do|Re|Fa|Sol|La|Si)' + acidente + '(?:' + qualidade + ')?(?:' + sufixoParen + '|' + alteracao + ')*)?';

    var cifraTokenRe = new RegExp(
      '^(?:' +
        notaBase + acidente + qualidade + extensao +
        '(?:' + sufixoParen + '|' + alteracao + ')*' +
        '(?:' + baixo + ')+' +
        poliacorde +
      '|' +
        '(?:7M|M7|m7b5|ø7|Ø7|dim7|sus2|sus4|add9|add11|add13|6\\/9|7\\/9|7\\/11|b5|#5|b9|#9|#11|b13|5-|5\\+|9-|9\\+|alt)' +
      ')$',
      'i'
    );

    var fallbackRe = new RegExp(
      '^(?:[A-G]|H|Dó|Ré|Mi|Fá|Lá|Do|Re|Fa|Sol|La|Si)[#b♯♭𝄪𝄫]?(?:maj|min|m|dim|aug|sus|add|alt|ø|Ø|°|º|\\+|Δ)?[0-9#b♯♭,+\\/-]*(?:\\/(?:[A-G]|H|Dó|Ré|Mi|Fá|Lá|Do|Re|Fa|Sol|La|Si)[#b♯♭𝄪𝄫]?|[0-9]{1,2}|\\/)*$',
      'i'
    );

    // Suporta tablaturas de solo/MPB, ex.: E|---0---2--- ou 5/7 ou 7h9 ou 9p7 ou 5b7 ou 5~
    var tabLineRe = /^(?:[eEBGDA][|#b]?|tab)\s*[:|]?[\s\d\-\/hpb~x|()r]+$/i;
    var tabNoteRe = /^\d{1,2}(?:[hpb~\/]\d{1,2})*$/i;

    var acordesSimples = /^(?:A|B|C|D|E|F|G|H|Am|Bm|Cm|Dm|Em|Fm|Gm|Hm|Do|Re|Mi|Fa|Sol|La|Si|Dó|Ré|Fá|Lá)$/i;
    var palavrasComunsPt = /^(?:A|E|O|AS|OS|UM|UMA|NO|NA|DO|DA|DE|EM|POR|COM|SEM|QUE|SE|SO|SÓ|AI|AÍ|LA|LÁ|SI|MI|FA|FÁ|SOL|DÓ|RE|RÉ|OH|AH|UH|EU|TU|ELE|ELA|NOS|NÓS|VOS|VÓS|MAS|OU|JA|JÁ|SOU|FOI|VAI|VEM|PRA|PARA|COMIGO|CONTIGO|MAR|PAI|MAE|MÃE|LUZ|PAZ|FE|FÉ|CEU|CÉU|REI|DOM|TOM)$/i;
    var marcadoresSecao = /^(?:intro|refr[aã]o|verso|estrofe|ponte|solo|final|coda|coro|parte|tag|interl[uú]dio|pre-?refr[aã]o|pré-?refrão|bis|x\d+):?$/i;

    function limparBordas(token) {
      return String(token || '').replace(/^[\s\[{<|]+|[>\]}|,;!?]+$/g, '');
    }

    function ehFallbackExotico(limpo) {
      var semParens = limpo.replace(/[()]/g, '');
      return fallbackRe.test(semParens);
    }

    function ehCifraInequivoca(limpo) {
      if (!limpo || palavrasComunsPt.test(limpo)) return false;
      if (/[#b♯♭𝄪𝄫\/()°º+øØΔ|]|maj|min|dim|aug|sus|add|alt/i.test(limpo)) {
        return cifraTokenRe.test(limpo) || ehFallbackExotico(limpo);
      }
      return false;
    }

    function tokenizarLinha(linha) {
      var tokens = [];
      var i = 0;
      var n = linha.length;
      var atual = '';
      var profundidadeParen = 0;

      function flush() {
        if (atual) { tokens.push(atual); atual = ''; }
      }

      while (i < n) {
        var ch = linha[i];
        if (ch === '(') { profundidadeParen++; atual += ch; i++; continue; }
        if (ch === ')') { if (profundidadeParen > 0) profundidadeParen--; atual += ch; i++; continue; }
        if (profundidadeParen === 0 && (/\s/.test(ch) || ch === '|')) {
          flush();
          var sep = ch;
          i++;
          while (i < n && (/\s/.test(linha[i]) || linha[i] === '|') && linha[i] === ch) {
            sep += linha[i];
            i++;
          }
          tokens.push(sep);
          continue;
        }
        atual += ch;
        i++;
      }
      flush();
      return tokens;
    }

    function ehCifraValida(token, contextoLinhaCifra) {
      var limpo = limparBordas(token);
      if (!limpo || limpo.length > 56) return false;
      if (marcadoresSecao.test(limpo)) return false;
      if (ehCifraInequivoca(limpo)) return true;
      if (palavrasComunsPt.test(limpo) && !/[#b♯♭0-9\/()°º+øØΔ]/.test(limpo) && !contextoLinhaCifra) return false;
      if (contextoLinhaCifra && acordesSimples.test(limpo)) return true;
      return cifraTokenRe.test(limpo) && contextoLinhaCifra;
    }

    function destacarSegmento(seg, contextoLinha, isTabContext) {
      if (seg.indexOf('-') !== -1 && !/\([^)]*-/.test(seg)) {
        var pedacos = seg.split(/(-+)/);
        var todosAcordes = pedacos.filter(function (p) { return p && !/^-+$/.test(p); });
        if (todosAcordes.length >= 2 && todosAcordes.every(function (p) { return ehCifraValida(p, true); })) {
          return pedacos.map(function (p) {
            if (!p) return '';
            if (/^-+$/.test(p)) return escHtml(p);
            return '<span class="cifra">' + escHtml(p) + '</span>';
          }).join('');
        }
      }

      var limpo = limparBordas(seg);
      if (!limpo || /^[|\-–—]+$/.test(limpo) || /^x\d+$/i.test(limpo)) return escHtml(seg);
      if (isTabContext && tabNoteRe.test(limpo)) {
        return '<span class="cifra">' + escHtml(seg) + '</span>';
      }
      if (!ehCifraValida(limpo, contextoLinha)) return escHtml(seg);

      var idx = seg.indexOf(limpo);
      if (idx === -1) return '<span class="cifra">' + escHtml(seg) + '</span>';
      return escHtml(seg.slice(0, idx)) + '<span class="cifra">' + escHtml(limpo) + '</span>' + escHtml(seg.slice(idx + limpo.length));
    }

    return String(txt || '').split('\n').map(function (linha) {
      var isTab = tabLineRe.test(linha.trim());
      var partes = tokenizarLinha(linha);
      var significativos = partes.filter(function (p) {
        var limpo = limparBordas(p);
        return limpo && !/^[|\-–—]+$/.test(limpo) && !/^x\d+$/i.test(limpo);
      });
      if (!significativos.length) return escHtml(linha);

      var qtdCifras = 0, temInequivoca = false, temMarcador = false;
      significativos.forEach(function (t) {
        var limpo = limparBordas(t);
        if (marcadoresSecao.test(limpo)) { temMarcador = true; return; }
        if (ehCifraValida(limpo, true) || (isTab && tabNoteRe.test(limpo))) {
          qtdCifras++;
          if (ehCifraInequivoca(limpo)) temInequivoca = true;
        }
      });

      var proporcao = qtdCifras / significativos.length;
      var linhaDeCifras =
        isTab ||
        (qtdCifras === significativos.length) ||
        (significativos.length >= 2 && proporcao >= 0.35) ||
        (temMarcador && qtdCifras >= 1 && proporcao >= 0.2) ||
        (temInequivoca && qtdCifras >= 1 && significativos.length <= 7);

      return partes.map(function (parte) {
        if (!parte) return '';
        if (!parte.trim() || /^[|]+$/.test(parte)) return escHtml(parte);
        return destacarSegmento(parte, linhaDeCifras, isTab);
      }).join('');
    }).join('\n');
  }

  global.formatarCifra = function (txt) {
    try {
      return formatarCifraCore(txt);
    } catch (e) {
      return escHtml(txt);
    }
  };
})(typeof window !== 'undefined' ? window : this);
