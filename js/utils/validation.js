function isDonorAge(dob) {
  const born = new Date(dob), now = new Date();
  const birthday = age => new Date(born.getFullYear() + age, born.getMonth(), born.getDate());
  return birthday(18) <= now && now < birthday(66);
}
