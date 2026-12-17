(async () => {
  const list = $('#list');
  list.replaceChildren();
  say('Loading upcoming camps…');
  const camps = await run(Camps.upcoming());
  if (!camps) return;
  if (!camps.length) return say('No upcoming camps yet. Check back soon.');
  say(`${camps.length} upcoming camp${camps.length === 1 ? '' : 's'}`);
  for (const c of camps) {
    const card = add(list, 'article', '', 'bank');
    add(card, 'h3', c.title);
    add(card, 'p', `${new Date(c.camp_date + 'T00:00:00').toLocaleDateString()}, ${c.venue}, ${c.city}. Organised by ${c.organizer}.`);
    const button = add(card, 'button', 'I’m interested', 'btn');
    button.type = 'button';
    button.onclick = async () => {
      button.disabled = true;
      const user = await requireUser();
      const { error } = await db.from('camp_interest').upsert({ camp_id: c.id, user_id: user.id }, { onConflict: 'camp_id,user_id', ignoreDuplicates: true });
      button.disabled = false;
      if (error) return say(`Could not save your interest: ${error.message}`);
      button.textContent = 'Interest saved';
      say(`Your interest in “${c.title}” has been saved.`);
    };
  }
})();