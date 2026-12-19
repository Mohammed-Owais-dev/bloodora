// Red cell compatibility: patient group -> donor groups
const donors = {
  'O-':['O-'], 'O+':['O-','O+'], 'A-':['O-','A-'], 'A+':['O-','O+','A-','A+'],
  'B-':['O-','B-'], 'B+':['O-','O+','B-','B+'], 'AB-':['O-','A-','B-','AB-'],
  'AB+':['O-','O+','A-','A+','B-','B+','AB-','AB+']
};
const picker = document.getElementById('picker');
const select = document.getElementById('group');
const answer = document.getElementById('answer');

function choose(group) {
  for (const b of picker.children) {
    b.setAttribute('aria-pressed', b.textContent === group);
    b.classList.toggle('gives', donors[group].includes(b.textContent) && b.textContent !== group);
  }
  select.value = group;
  answer.textContent = `${/^(A|O)/.test(group) ? 'An' : 'A'} ${group} patient can receive from ${donors[group].join(', ')}.`;
}
// Display positive groups first, followed by negative groups for each type.
const groupOrder = ['O+','O-','A+','A-','B+','B-','AB+','AB-'];
for (const g of groupOrder) {
  select.add(new Option(g, g));
  const b = document.createElement('button');
  b.type = 'button';
  b.append(Object.assign(document.createElement('span'), { textContent: g }));
  b.onclick = () => choose(g);
  picker.append(b);
}
select.onchange = () => choose(select.value);
choose('O+');
