const Auth = {
  session: async () => (await db.auth.getSession()).data.session,
  signUp: (email, password, data) => db.auth.signUp({ email, password, options: { data } }),
  signIn: (email, password) => db.auth.signInWithPassword({ email, password }),
  signOut: () => db.auth.signOut(),
  role: id => db.from('profiles').select().eq('id', id)
};
