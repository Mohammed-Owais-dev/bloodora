(async () => {
  const camps = await run(Camps.upcoming());
  if (!camps) return;
  if (!camps.length) say('No upcoming camps yet. Check back soon.');
  for (const c of camps) {
    const card = add($('#list'), 'article', '', 'bank');
    add(card, 'h3', c.title);
    add(card, 'p', `${c.camp_date}, ${c.venue}, ${c.city}. Organised by ${c.organizer}.`);
    add(card, 'button', 'I’m interested', 'btn').onclick = async () => {
      await requireUser();
      if (await run(Camps.join(c.id))) say(`Interest saved for ${c.title}.`);
    };
  }
})();
