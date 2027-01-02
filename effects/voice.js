// Vocal intensity at 50 Hz in source time, before spatial attenuation.
// Final takes use only the creature voice, excluding impacts, cloth and echoes.
// Per species: low and rough growls, sighting call, capture and final.
const callLevels={
  basement:{
    low:atob('AAAAAAABCBMfJyxCUlRMSEdBPzw5OTlEUVJTZIeDgY6gt7quqM308d3c1c7A8/7o38+/ranSxbKgkndlWUlAOUJBOTAqJiEeHBkYFxUSDgoGAQA='),
    rough:atob('AAAAAAMGFB4ZGSgsKiclKjcxLywlHhwoM0FtdmFwa2tiWldPlrTk/fTZ1971/fXq39bb1byjiXtpXFNIRkI/MywkHRYPCgIA'),
    alert:atob('AAADOm/F8Ofr//z58u/i1dfX1NP26OnXysO5sKCap7Oqr8O7wKmfnpqno56PjYuGe3RuaGFmY2BdXFpXUk9KRDswJQgA'),
    grip:atob('AAACCkzH9ePT9vTU0+PPu+Dmw7/ay7bFw6iky7yjrLmimL68obfOs5vDxKOhuamVtcivp7eqmbKwnJWwqI6esZyLjoVvbG1gVF5cTkpQSTw/PjUoHBIDAA=='),
    final:atob('AAAAAAAQLz1TVFFQhZa5x8vo7drFp4FwZFdJPC9OTV97wuv5+//88Org2dLIvqqel4+IdWBJOThITHGavMfP0s/R1NfTz9jXztXSzcfHxcXLw8nJ1NjRy8S9tbKwsK2qp7O1wN78///59evg183GwbCjk4V7enKCmqOno6mrqKirqLCrp6SdmZaVlZeSjpCMi42JiYmLj46JgYCCgnt7cmxhXGFpcGyHoL/N3dzKrIdzYE08SFBrreHv+PDn3dHJwaqbkYVvVkBBQ26duMTFw8nGxM3KxcS/vbq4tLi5tamZjoV7bl9LOi4jGRAKBwQJGiAfMTAxMCslO1VRXnB9hoebr7GimYqBcV9SSkQ9NC0kHxoTDQgCAA=='),
  },
  library:{
    low:atob('AAAAAAQHChAUFhogHyUrLzVCR0dSXHB7eXFva21tbnRzip+yytbX1dPS5vr5+Pfr6//7+vjs2LGdkpbLyMq0ppqLfHWCg4WFhYh8d2xiWWVfUEVAOzYvJiAYEAMA'),
    rough:atob('AAAGECBDVX18l6ugrLKpp6amnqSkqKvFwL3L7fDy//T0//vv4uTi4OPe6+bY08rGxbu4z9bP493Y1eXl497bz8bG5ff2//nkzamPgHhtZWBiY2JyZVpSRzsyKB8YEQsCAA=='),
    alert:atob('AAADOHOWss3g8fL6/v369/7/+/T09PP18fz/9efZyLu5zNzU1tTX1tTu9OHTyb6yq6CboJ+elJeal4+EeG1nZF9aVVFQSUhFQTsyLjIvKyYkHxkTDgkCAA=='),
    grip:atob('AAAABC+W4+j////kzLmsnY6Bk7Oz5OHaxsS7yd/ZwbG4zdHIwLKqnZmenZyNhYZ2aF9aVlZmfZyflY56bWlmXk87Kx4UDQgFBAwaQHiSprurpK3T0cvSxMDQ2tXJvry/t6+1r6CbmJmTiYB+ipuenJuamqmvwLfJu6Kbrqq1yrq0pJOSkYqDfImKjImBe4KOoqObpKOBXj0MAA=='),
    final:atob('AAAAAAAAAQMEBQkRGCIrOUBJV2JmboKVrrnBw8LNzsW9xre26//19f/////////59Pjy5dXO0djTzMbEzs7JwLy7u8O3rqWThHVlVklANy0mIyIpKCw0OTw8QE1bYW1ucnOHn7SwtdbR1dnU0s7Lx8DAuq6lpKajn5ygn5mTkZWSiX9wY1RGOzEnIBwaIiczODxJUVZYYHF+kZ+ioJ+lrLKqoKypmKLQ6N7Z4+Dc497d29jXzcvNycG0raqzsa+xvb/Czc7KxMC8ury1pp2Ug3hsXlBFOzQrIhsUDgkGBAICAQEAAAAA'),
  },
  restaurant:{
    low:atob('AAAAAQgLDhwqPl15jcbUzOjl3+zq8uXd7fr26PD37PXz4uDj7+bw//fm2ffq/eXe28WvqaedlZCHfnt5g3ZuXlFhZ2ZdTkE1KR8WBAA='),
    rough:atob('AAAACRcrPll+qMzJ1tPl9vn////57Ozi6/Dq5/Lf1vPv/fTS0ubw5d/Xz7+pnqSml5KHhYqBg4Z+fm+KlIt9dnNqYlt9i3xxenNiTkA1KB4VDgkCAA=='),
    alert:atob('AAAAGWymyN/k7fDt5eH08+rb1dLRz8S1wNne+f/68/Lq5N/c1+fp5ta2ppGFg4CEhpOVko2GhIR/dnF/j4R+fI+oqKSrt7KmoI13allIPTImHx4YEQMA'),
    grip:atob('AAAAAAAAAAkrWp+5tLrB3NnY08PU3tvs4tLPzcPEwOni3tL1///46u/q2/f+3sfG6N/n4djZxrenlIuIo6y0uaijnZaRlZGMiZKRmZ2Sh4OPnpiNipSKg4F9enp4cGlhXWFeWVdVTUI+OjkzLSckHxsXFBIPDgwKCQgICQkHBgUDAwMBAA=='),
    final:atob('AAAAAAoZFxUZKzw4MjY5SEtgeXWOkpi/ytXPvca5zNTI7P//9ufWxOv4/+nUvL3T3e3u///+9fb08urh1dHNwdbS5Orx8OXXyLGjlZWNd2RdUkI0U6bIyMSzp6XM0NK9r5qXqLbKyM/c2NLKzMvNx723raWfnqWnzd7r6Pvo1NHR3fL36tTDqoRjSDcwKiMlNDIvM0BJZ2uBgJ2ywbezqba01d7ayamFbWBla3iJkLO6w7a1rLayzePVs4lmVkxNTnJvgYyTuMDYx7+5tNPGtZmCgneBjIiptMnQu763qp6Hg4eUioV/hoKcq6igkIuao5iJhZGYlpWOg3hvZFdJPTEnHBIMCAUDAgEBAQAAAA=='),
  },
  exit:{
    low:atob('AAAAAQ0aGSkzPH2Koq/H1eH7/Pr1/vb06f30//T/+e3W3NnSv77GwdXEwrK0qrCroqekoKGdmJiRj7SyoJqBgHtoV1NjYVpUSz40LCkmHhcSDw0LCAUBAA=='),
    rough:atob('AAAAAAAADB4xPlVfb32isq3MzfPu6Nzd2N3e0s705+Tk7t7r2tjKy722sLKjrqafqLG4xcDD0tXr59zP2ODi/N/n2ev///3Wz9DG6OPbwaagnZByXlNEPDs1NTw0LiQcEwQA'),
    alert:atob('AAAEEjyAp8HQ2fr47v/+///y6N7Pztne4eDc29nj+fny7O7k4dnY0c7U4OPh1NXd1NTS0NTMyNjNwLjEu7ezt8G+uLaznpqhlo1/eHBoX1hUUUk/PT08Oz88Ni8oIBcEAA=='),
    grip:atob('AAAAAAAFJUhlgJCfq6Gour22trSxtc3MvsDMztnY29Xg3drd397d2vn56t3O4t3a29fc6v798ejh4OXl4+Hp7+739vX5+//8+/Ph0MTNyNPHu7KsqKeysamil4yJgXduYhcA'),
    final:atob('AAAAABQ7TWF5kpuhq6mvyMjCvbusnqSgnKCbl5SanZ6Wq6efnrrRycjc9+3t/////PXZydLNzM3IwMDMyMfD1s/Bur/PxMG9wLjK09XTxMPc+//x6dvLy+PZzsjAur+9v9TMyL+0q5yRj5CnsbayscDLysbGwcbMyce/ucDW2MvCsqappJyUj5CSkp+Zl46HenJvdYB8cWNXSDUiFg4JBgQCAgEBAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAEjFCTmF0iIaRlZOTqrKtqKellYiPi4aJhIJ/hI2MioGAfHFkW1VPRTsxKB4UDQgFAwIBAQEAAAAA'),
  },
};
