(() => {
  const O = window.Orbit;
  O.register('tape', root => {
    const s = O.state;
    let people = Object.keys(s.people);
    const deck = s.local.tape ??= {side:0, heads:[Math.max(0, people.indexOf(s.selected)), s.step]};
    const reel = '<div class="tp-spool"><i></i></div>';
    const key = (id, label, icon) => `<button class="tp-${id}">${O.icon(icon,20)}<span>${label}</span></button>`;
    root.innerHTML = `<div class="tp-bed"><section class="tp-deck" aria-label="Memory Tape">
      <div class="tp-top"><strong>Memory Tape</strong><div class="tp-sides">
        <button>A · People</button><button>B · Workday</button>
      </div></div>
      <div class="tp-case">
        <div class="tp-label">
          <div class="tp-line"><b></b><strong></strong><output></output></div>
          <div class="tp-stripe" aria-hidden="true"><div class="tp-glass">${reel}${reel}</div></div>
          <div class="tp-note" aria-live="polite" aria-atomic="true"></div>
        </div>
        <div class="tp-head"><input type="range" aria-label="Tape track" min="1"></div>
      </div>
      <div class="tp-keys">
        ${key('prev','Back','skip-back')}
        ${key('play','Play','play')}
        ${key('next','Next','skip-forward')}
        ${key('open','Open','external-link')}
      </div>
    </section></div>`;
    const find = selector => root.querySelector(selector);
    const sides = root.querySelectorAll('.tp-sides button');
    const slider = find('.tp-head input');
    const play = find('.tp-play');
    const head = () => deck.heads[deck.side];
    const length = () => deck.side ? O.events.length - (s.decision ? 0 : 1) : people.length;
    const number = n => String(n).padStart(2,'0');
    let timer, lastNote;
    function stop() {
      clearInterval(timer);
      timer = null;
    }
    function update(reason) {
      if (reason === 'people') people = Object.keys(s.people);
      const side = deck.side;
      const end = length() - 1;
      deck.heads[side] = Math.min(head(), end);
      const i = head();
      const event = side && O.events[i];
      const id = event ? event.actor : people[i];
      const person = s.people[id];
      const title = event ? event.title : O.name(id);
      const caption = event ? O.name(id) : person.role;
      const text = event ? event.text : person.memory;
      const progress = i / end;
      const shell = find('.tp-case');
      shell.dataset.side = side;
      // Wound tape area, not radius, is proportional to elapsed length.
      shell.style.setProperty('--tp-left', `${Math.sqrt(1 - .68*progress)}`);
      shell.style.setProperty('--tp-right', `${Math.sqrt(.32 + .68*progress)}`);
      shell.style.setProperty('--tp-turn', `${i*85}deg`);
      sides.forEach((button, index) => button.setAttribute('aria-pressed', index === side));
      find('.tp-line b').textContent = side ? 'B' : 'A';
      find('.tp-line strong').textContent = title;
      find('.tp-line output').textContent = `${number(i+1)} / ${number(end+1)}`;
      const note = `<div>${O.avatar(id,42)}</div><div><small>${O.esc(caption)}</small>${O.esc(text)}</div>`;
      if (note !== lastNote) find('.tp-note').innerHTML = lastNote = note;
      slider.max = end+1;
      slider.value = i+1;
      slider.setAttribute('aria-valuetext', `${i+1} of ${end+1}: ${title}`);
      const label = timer ? 'Pause' : 'Play';
      if (play.textContent !== label) play.innerHTML = O.icon(timer ? 'pause' : 'play',20) + `<span>${label}</span>`;
      find('.tp-open span').textContent = side ? 'Go to step' : person.human ? 'Team' : 'Profile';
    }
    function cue(index) {
      stop();
      deck.heads[deck.side] = (index + length()) % length();
      update();
    }
    sides.forEach((button, index) => button.onclick = () => {
      deck.side = index;
      cue(head());
    });
    slider.oninput = () => cue(slider.valueAsNumber-1);
    find('.tp-prev').onclick = () => cue(head()-1);
    find('.tp-next').onclick = () => cue(head()+1);
    play.onclick = () => {
      if (timer) stop();
      else {
        if (head() === length()-1) deck.heads[deck.side] = 0;
        timer = setInterval(() => {
          if (head() < length()-1) deck.heads[deck.side]++;
          if (head() >= length()-1) stop();
          update();
        }, 4500);
      }
      update();
    };
    find('.tp-open').onclick = () => {
      stop();
      if (deck.side) {
        O.seek(head());
        O.open('room');
      } else {
        const id = people[head()];
        if (!s.people[id].human) {
          s.selected = id;
          O.emit('people');
        }
        O.open(s.people[id].human ? 'org' : 'foundry');
      }
      update();
    };
    function visibility() {
      if (document.hidden) { stop(); update(); }
    }
    document.addEventListener('visibilitychange', visibility);
    update();
    return {update, destroy() {
      stop();
      document.removeEventListener('visibilitychange', visibility);
    }};
  });
})();
