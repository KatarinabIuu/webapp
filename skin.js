// A small software depth buffer for the animal's skin. All bones share the
// same surface. The light is evaluated after joining the shoulders, hips,
// knees and elbows. Each joint shares a single highlight and shadow.
const creatureSkin=(()=>{
  // 32 x 32 luminance samples from the three original back views. Store
  // these tiny height maps here so file:// never needs canvas pixel access.
  // Atlas patches (x, y, width): library 147,116,40; restaurant 171,128,52;
  // exit 157,90,71. The longer relief maps follow the spine and ribcage.
  const maps={
    library:'WJSgSi9rgp+skH+RtLnE0Mmmm4BRR1pkVlV1cV94cWlZTk0oLmiSpK2hiqTLwMLl5L+igFFJZHJZPVp5a29pX1phXjlVhKGrrqqft7afpMTQv5t+WU5kdmRAOmuIfWhXX15USY2hpa2tra6/m3SGq52Qin9sWVtvd2FASHeTZT5mVFZ4rLGlo6OmpZRfQ2iklm9vfn5kYXmCdmVLS3RfNGxwhaausKWdmI55XTAuYKywfGVvd3F3i4Z7gWtUQ0hAh6KgkaShoJl9YlZQSUJuucapgmNQV2mEkYqKgnlbRzqtqaOhrbS4lF9SZWVlZpTE07uacD02TGNqY2lucHBmS5fIsK+iwcaGVGWAb2Z/rcvesoBuU0Rpf2tTVWBqal9VTrbLwb7SpGBedH1/hJGgxcWdf3FTPlRtd3qDfm5nZ2QzccO/qKd/ZX2UjoSBj5OrqJWUj1VBQTRIdJybeGdnZnBrnb6hh3tcVIqchXR2h4+nl5CLZ0E4UExKbIuDZGVoiI6mvKiSeVdjlZ+Gbmx/k6ebkY91SkNocVNKWWdqYFt2lZ2um4BnZ5iypop1anmOr7CXlXdKTWp/YzYsUWxqbXSClqCKcHKQt7Gvk31qd4fQ36qBbldjeIhxMhc6YHmDeIShwoFigqWsrK2ZhnJ2nOzooWBVVXumoG5FQUpTcYqKpqykYluKpa6wo4+CenGDw8SBa0pCaZqZaVpualdVdHqTqHY9WZCjsqqbiHtwa2yHqY53YTc8bHZfanuHc1dWiGZmSDtmkqOtppmHeG5tcHGqqYl1Qy9efHiFhZGGb1tdSkYlOHuiqaWln5GAenp9hJiai3JNR3idinlyfYJ4Zmp3XCRmnKmxpZKZiH9/gX+OoaSDcFZcj6SHZlFZe31sgpVTV62yp6eUdXlwZHR8faTe2Y9vZGGNnYd2XllwgXqYjFGGpqGcfl9Xa2tLYX2S4/3/xYSDZIuhlpiLe3uBg4xpaoZ2a2lXT3Kbi0tHdI+ejMTgo5pkcpiopJ2IaHB+dXqirqaGV0RbhJOFVUpnc1xtrrmPnWRikquikGBRb4eImay4vZhcT2x7eJSUdl1QUYqtbWKLc2KOiGtQS2iNi3aAiJqoj1JPgpeTtqNsQzlTk6d/WXR3bo93TlFgh5GeepCnn59xRHe0o6Gwdjw5TXK04Mt2aWxjemlgg4V+fpe0t8Czg2NEksN8cXdTXGZwjLfnz6uBbFtkdXN8gY1ydsCvt7qgZDpnmYeKmY+KiouKpeHTuJl2W1RtfXlzgGxfsMCzoXlRQkR1pry7t5+WjYmV29nGso1bRVp2fHtzgXa3pXE8PEZreH6XsrajoaOjh3iyy7aYfmBJVnp/d3uJiw==',
    restaurant:'lc+1h4eNk6GmtLm0uIKGmnaGpamnm57QjGpvdohvb2w/bHJtgqurqNX+sKKml+XCotjRqomUnK2MdoSfgJV5gH5/f2ppn7qL+sx+ir2VfYaqr66XfImojIV9dY+MdmdadZODiXmOyqCjbYqUnpWAnsWmlG6BfpiRf4SOdY92VWhZS1lUXn+3tImmqa11jqOjpbjGeG2EtNeux6ZhlXhaZp2OakZpiGyJjZ3At5KYpZuFlJZshNfKuK2ya2yCd2BruYV3k7S4cXp+d4epyb+liJGdpouAa8Wej3lgcHOefJF3anOToqmCfohvd46v0ZF2itjKu9iJsYlua2xoqLa6eZFgX2t8foGMj4uIipqjjH2oyYqVtLSUfn9qgJKbiXFcqFlQWl1ycIF2g5+4lLe/wLyCj7SigYCGcmdkZl9NPouTh2ppdoSAko+MvrmS2+++ury7m3x4dHJpWV5NVj6EbKmAnJB9dYCHkI96gX54xLfEtIh3d5ONem5WXW9gYpRigmmOtGBdc3ZmcIWmupPU6qSOc1+L//+hh5RkamGGcI2mkYedd15bdGxhs7N5Z26eiXJmW3zQpHBlZmRZgXiRrbF1wriEhpqFdZnRv2RZU3pjaG50emtbX15dX4qzl7S5d1959KVr+nyYt7+Ibk9WjFpHaYOBcXNqY4B4jXeOg7lqa2CR30KAbYqEdmd8bmNoUJe5n6l8b3qJkGqalp/C0XtqZ195Xz2jjGhdbHKJiK3Yn2d6nopOZ2lSc8qR0d3g3tCieGF1YHmrmGdcd5m8to2TnIx+b1lQTVWje5epx9qvj3RhUk5ST1yZm4RujMHSloKDf3VrVkw8r1xhp5KZr3t+h4FQOjk5XGBoapO13dCLZ393d3RlLoCASKm0r8GQdoWbwZZEQzZbnJaqh2i2zHNqeXFmY0tgmk98vqCduXxph4qasXCKR09wdopoTl1kXHaNlm5ei5VnZV9jXWB2bWx8kn+XoIl3RTxUgqV4TmR1gZN+dGliUFBUXWBdYFlPZIaEeXahaHhTOk56kZ6AaHx1cW5dPT1lnLx9fGhdPDFecqqMbnmaYVk6SVyIkJmMrXZ+dEE0ln6I1aWVlHg5YapFk3JkZ3tNV1U/T2J4gIFuamZaRF2JhYp8ioqAg6mdUWNdZGVrVkeBaEpNWFVNVVlVaGJCRVuKjm56iHZcoapIeX9Wc6mEaXtgY2lkZFZNOSuhgjQ3WYx7ZUxVVmR6oEYyR1p2iHtpT0R/tYKBfWxAK1hYLTRqfIuUaDhHgGx5Vko4R2hvWV9LTU11r6mNk2xUWFY5Rop8hnZUJHx5YGdbTzxEYF5UX0xNU1NqpJWIb1JQUD46VW5sXjBOeYdnbg==',
    exit:'lreFp7StpJWpi350jJmKj3x1eo6or56YtsCtgZ2Fh4Wpyoycqby2wqyKq6uNjHh0fJCpn3vDoZCHk6Kem4mUnPt6k6q2p93fkJ2Wo5V/X1Z2momLraC73oFufXlyd4aFfpOstLOypKCysqaNdoWMooZ7h3qKkpCAjG5aWmtGXGKQrciukLmRnbCriId8hpGTbW9tTlZfbqxkTEdOSUtPYZGjnoy1paKsiYJ2jcO1pnFxYkdRXmt9eFp3XWlwbXZWoJh7eqSmlZSXfW6JgYWPf5iVdoujq6eqjY6zoaCuinGfm5x+g4mEiaV0hKOdlZiNk4iEmXZ4mpyNhn2brqacX32RnZd7e36AfoWXkJacjJWSp5B0f4uSjoRqd1+BpIJsjZrDknuVkI6YmqWjjYNwUkFhe5KXlKTLzKahimtQYJmcnYOKdZiuua3Yuolxak9egZycrbfJvZC73LSpm31gdYeie0uKyZvdoKiVaF1KdHaFh8jk6r/g3rDV0tXKxL6Qap51i57LtsC2pZB+dpqMq5u9mmxrnIaHnq6crq3J0pN5f4aRjuPGto2ThWGpoKGgloZ9YIOMmomVim9rc2d2jJG+s5yynpOCeXBokKaGlY2Kd1U7W3l2foGTelN8fW1rpqmyxLuihXZ9sniPipVyY3FpYmRjUUpnb2JWTVRofHOZsKSWo5RzZ1+Kdnp9c1pdTltcWkNHUGReUjtHg399gZi4nKCRg4aEg4d/bWJdWGpSX1c5OEZXVj87RFRYbnV4iXt5k3OEvb+Za2xdS00+KS9QMztKUVNQQUpJZ1s2PEuSnpObgoeqhX5xZGVDOURYfnlrgIGPb7accoxXX0IuHJeUk3yHroB0eG9hUkBSQzpCV3GAeLaSaWWGcIF/d5JncH59fICJf3RiVVVMTkxVbltLUF5QTmSAhIN/dXBucX15ipOOjHZ0c2VvekxbbnRjipZ+Z2SGn5qmwYJ2cnJcUHmEc3V0Xl1cVl9FVVJRd3pvY4GZnJ67pWl8g49/f4GCZ256c1pORTo8OEtqamyFg4mJgZGKnLK82uO2s7WvlJWBWVJtU0g0JkFkZl55kqywpKCfpKq/pNfFsp6QlqGkrX1paGBUSzFHYFCCj5ekpJiinZ6Yi7KSfXx9fXyEka6+aFBLOi8qU0tefI+evY11joqjn4B6dmleQjVfbnN9aZBLPzgrNmhlbI+ZrZxpfHN1d5GPYnCCgXRrlZl4XktQaTErP2o5eo+u2a5yUGBfR1RjUD5haG15cXm6mVJJQW+BJlFndn+BrsbPv5GEb2NtLSAkQkxcUlxTSFtjaFk/TUZVXG2Om8Pqw6+Hd2tjYFE2RFFgX0Y8OEZMVFBBNUI+OA=='
  };
  // High-pass relief of the spine and folds at 36 x 60 samples.
  const folds={
    library:'WUk8JxUAAKuVg8BhZ2tnYmRbXnFvZnF1fYkAAAAABh0pOERTTDsvHAwAAKWemIhtX2lwc1h5g4SJlH6BhZihqLgAABEdKzZFOSsgDp7UuqijjG2GkZCPjaKgnJqWoqSjkIahvbDBzwcSHyo4LyEXpNbFwa6hqZ+ZmaytsrXj06uQhYSbjKO0w8fD0+f5GCIwJxsR1NTKtaecjJydqZutpc23uKWloo56pJeYo6W2ztPc/xsnFQnCvMa8kZKNobCgn4ayw8KCb4qMramkjIaajZWkv8q/0QsXo7ainqeip52bi5OWhIh5b4FeTnWhn5qKmIehtpubnKCsqsEHc6ORi4yTnomGloeDcG9sXG5rbnBsZGFndYSLhp2Ki5igiqcAYI5ycoFyamlZP2ZoXmJiXj45RUZMV1haYWNiYlJjf3xwaIuFn4JkTFdaVTc0PUFAOTwwTG+HoGlHUlZPT1FORUlNUlhWWn53kW5KMjBBMiciJRIxV0deen+Fko5kVVtVLxgqLTkmKUFHPmuGbS0kIhAoUIt7Y2+RfHV9n7u6pp2UoJqvimc3EgAPGywrQEt8wLu5wqytqJKdkaKlm5CIvsDYwI9vrpG2uK66ydfp3tWjnpypypXE0MC9tZzbzayZhICUjIXLZFVjWGmls7OzrLDc4sHDurOglYl+hYXp3ca+n3Ctlat9eI26q3V7fZt+eIattre+1KadqqyXODt2LnZzj62so5J3ZGt8YoB7b3VJnKhuhqK1kJh2hV5pcHiJpYl8c2FPWYSLoFBUcaGcXWycrWyYgmJPZqNzXlNHWEAYV5iqcF+hg6qTbZV4fYaMpJdLVUSUl1Rdso6Faa6CgXCKdouPc2SUrJ+7r7Wzdnh7bGOfo3B1hYaJuTyqirqtpZl+qIfCeKaijnWteN6Ed5aIhot5gni5hGBzh4xkamqAhGyiSIecmo5jd5uJkLR+NWR1XLOGrZuInYusuZC3i7aG/5Y4tm5zRniAY56XnKickLiqhx9Yi5TOw6V2hGeWcY6MK05abVqGZcmpc2hV0ZigiXqFS6GlpYczc5KurZObqdCfk9doLItp2VSEWoHWn6mdvpNaZFVWOt2Oza0PHFpmmpF6eISq05eIYW12xmqHq1R6naWZnZV3cVYIdL6u/6ssACZIUVN1aniKyJFbmYRjdXulpk1qe1Sje39pXCMJesvF5nILKlNnRUxNXJGVh1YycXqAwm2Mn3lmZZ54mFhMJzQJU5a+kysLZ4GKhGpfiJKSWyV6c15vratkd5h8OISBimhRa1gzL4DIRDRFi6eJtHhhqYZzbXuaiz6LhWdWZJyAhGt6iH2TlZNtH0OeijVlhnu+nKaKnZFvP2ixRJF3jt6OTk+QqYRwl6eXsItzYiNPnmpaabGSr4OOio9ripVYUaaSwdHDX4RGmY12ZYC+oaCNTVI4kFtzkFN9jWNgnGWPnYd+sJmbMYpyh4CHfXhqdHyFlGlwa1iOoG99a3R2YHuQcpB+f6mnrn95XrfDdVp8cpF8bpBob5BRiliUnHF6cXlWTpNionZ4i2q6jliacoeYkUtcg5qMi5yZcJJfYnwZmXJmfWpnh2qJlqFxcIGhb5WuenTSjWiFbUSWi4J8qn1zUm4PiHVrYZlPc4eicVhLdJBpa6OWc2WGhFliao6JfI11aKtPZm4BG4B4cXpXeIllapSPen08nqGLbnSAo29tnWqCkJRfj6KQP38AGpV7Y19qaIODja3BlGmAV0mOUVx9nZ9vkKyQf6Woj42DfGcAGsSFR2xFd36ugph4eYebUICKmzpBsXt2eWJplLZ8iMORmH4AFsmGY3p1iqdlZW+wvruUPXaeqouBn8eeWVJ8fniKiYakw6lpDwWAkK6hnHl3m6+Ok0uCqsacrZR4fM+ZUmJYZ3uJf3d0iailBADbioWIm4qngpiMb0hUS3OIhWllkOCEWsi/oJqCaVSUcp6EAACUgpunwsCgl4SQc4B1fIyVbnt/YqF7QmimmKiHbH1Kk3iSAACzuL+fnKvDY35aeHeGl3+aZGpmcseHeXCPkpZoZm26pI+AAKKuonNrbVxOgHGWpZmcsauhjmRyanSFYGhopJuZlcKSP09jfZB7i5CQhKKAbEAwUZCpm5qJl5Jxm6GzxG5ll6N+nXxCjqqmlG9kl5Sfh5+kiLyadR5SV+mPepesg92/t5d1YKQ7O4egeIpwRGR4nY5+lpKUj3qfnY4QLl39mZJbfpWLgoh4foohtsKdXGZgAH98j6GOiox6l8mD2Hd/e02Skraih4GQVWmYeVHb9LaJjHqFOXmAjn95k5BilYaN2518fVqWmIqqfZqjom+Lhx+16HiPhHZqdF2LpWdfdWmaiYp7pJ2LipQ9v42Ln6Sin5KLfFeJhKqJhYNtcXt6nXBpoJ6olIqupaahXJCCTHBpiZuIlXFhK2GcpZGSmYuPYnSBj6tnfKJ8lm2cdpyll52YXGuMmYNrenxsPJedqYOyenp+g4d/j4qLjXy4mKKWmo+Ojn2Rek9lallfeXFGWpidlqJ+gnZ6j3GCjVuAlJSDi5mNiJSWf4aRellXXk9icXdlfWWKn256kJ+fdlZsdY6OX5Gfj4Z9eGt9iX2NlnhSb358dmKQi4Z8iYR+foCIiWJpk358f3ticX1+cniBgXuFh4JheXtcXXZ/c2Zqg4GXanB+iXVycqWfSHBsYV5qbnWBdXhwdWFZbFhgXHWEdm92c3BzgGxol4WJn6CMW1xtZ2Jsb3KJc3BrUlZdVVVVZoKBfWxqbmtrbGRcgWaQY6GUXEBhe3JgXXB0b21/ZHOYbmZrZm6NfHFvcnJxa2V9eHF3kZ+XmY1ua1lTZGhyd2MoMK+heW5ndneOkYuCfXN2dIGR',
    restaurant:'HA8IAgAAAAAAAAAAAABIHD5YaG9+fXAkAAAAAAAAAAAAAAAACAAAAAB4U5utv8OulcCqn46avsmxqL2otcPP4tXZvZpTAAAAAACNl9PbvLPW5d2giae8rZOenqu2mmyei3t2wOPStLq7xY2AAIvJ5dnHqqzx6YXKn13P3IR4SjY1MUGDtK2VR4bqwaW+ytaqTdzl/52/oJGLrIzEc423dF+LkHjLq7TMoYuijqFseYOWnvvOk+Ki2oWbdG2WgoIQoIWv2JNaoG92aVEpSE99qXSTSjJuwaacxqOCcoBycZ9hVkMkrXancRFKvcGiqM7QyH1PSJlkgpNnepOSmmqFf5piX0uPmK+kTWyZgL/fy5qYVJiBoKWjxp9+J192aHeYpXWRYJlucWmTeUOFsDmtKg0AMm2bt1UzDQ49VYiikXJrX5hpm4OjjGZUcHZXzZKZLBR3rbqlpMCm2p6if9rwuS9BdqsnmnuEqnCwh1E6cE6iTFRxt6CVj2tBfDNERHybfXR5ZoSGUIS1Qn+jrYtlYWOQjHlHO3BgRUtCgYZ1eJGhc5qWVzY0S0FUumegk2C0kI1ptGRkaUyAdGD+s9WPzLmuxGPCuJacdPWVkJTXSoRRUluJn2OKiHM7qZqY+FxPuU6gfHVtSlk2HkdCVI+RaiZ2XVDEbhpvAHiEazeIR268tJJ7cF1Jbxc5VuLx1Pq+Vk13tsywtZB9YgBIAGtvWxV3hI2Sl8tmhpbMs0m50khdQnt+m1eqXryM3pFemTl2AIFbJbRUW7kyOWLDhY1BdYhdwMDZg66zTVp8b8JodFnGVXNxe3lk1KfEwLZ5cIOIWoiWb3q8qXZ+GLHg/kZZU43EvmhNhJJ/P7u51ZHHq3OsfGZ/Z0tyrnyBc3V/b311fGhulLV1SZHv08fGpYSmhndOt2Sx/495YUV+bNqzL1M6bltEWE2siJlwrn1CeXiLtaaARVBZjKqhg7+lg3Q+ZS0/erGfmE9JdJI/z3+svpTOZWtRt5SGhjlZo46V8V5NcLyybXHmVWZ9f2eHUHiYumHlkV5jzUxDquKLiniZgH9+rDVDuW7VwnSHy82S/3jAkUE+r0F3e1dE3NlK/2iiWVYgOUaRbn+/g6ZtgdfjcqmBktm0YZKPh2g1gWMtUmx7/1lZRGbmg4hWXnZcTEFWe5uP73yuTX5keqiKcH5kPpIdjWROlmRJWFWCYHx1g30mZGtKWEJHPzRXXyw8ULpnsYaS/5OOht4//555kcB+qWFrdKKZdlgvckVcZHD/XWA3PFdtRHJdS5SOe7iDj2V7mHlLn6u7rrR3gGh+t4HHgZ2jX4ZLTdmSfMeCvHpiYHhqdGSBU0Kjh5Sb/4/aMqWIekpBalFGZXNMfqr/mbOIeKW1cIuZUDRWTKSnhHV8gnRDoI+1p5uM1ojNsZlvbqiXVNGFZaFVWm2tjZpXQX6FYmxQfXuidJuNdLph/v9xd3/YmVtzaE1qVaRYmzyoHo5Qs4NLoXllkJGllGSwxYHQh5Jru4hWi2L/sTJob2lPpEmZNWxBjZwmT4KJVy5PZbVxU5px1XSjVplDY0hgdGpqMHmSp0ODZVHHf2CbMkdkaY9IVERJfWSBlqh0Zn1Kln2hoV9qfnyfoktyk16HNaGDy7C6oVt2nCRGjY+DiFOkvmpOYn1ZZol9WaBLgVZyjIpZVbmXe16i1caxnlqmYm61f9WuNn1weI1rvaGUy2YuW1hka34nvFYonZKEse+STzZdZrfDeqZxVzaMk/Soi31STL4fbntwVXRDO1qhi46XWHf3XoU/bYKtq1qOTihg85qYeXuYdn93ZKM/anUkkti7trV/tn6CvYhqffBXUm1FS5O7/XPBiP+bw/J6Q4VBYV5F1aKkoIrTfWl+ZFTgWmloUZlegYfYPD+noJNjqZziMlw6KyiTyIShbpKrqJN+WuVTP6t9oIpVaqLPL52e+m+LepSQQ1AaABvJqdWK5VtLe6uESnTbMayP1IFhc8SbtsOCgqiVjH5raUUIAAaBWXvBl4BcYt2Cil2YlT69dppWcmQ7fKqMhEYVMlVqqT8ODjFnlXBVoHnWUkLrhYbDb35itIFbm6m1bG2BZVOHcXSqeTUJQmLGxpW6QqJnmXOEb2Ca2ZSAc3w9m1iR6XllWWOUaZXJ2zAwIL2Myp+eEDFISGq2iHpRkmx/r3dKiUuQaVQxYWTmprD/spE2ZpHL1p19jTGtPYthUJhZZ4OvZm1miKqYiVKXpsNy9JN4jeN5kYKMhanEyJxrRUGKaMJkkHiGpFBjmXR+ZFVjxKyglWmKpa2Ge2dXfYW6v7B+oHZva4TFc2OOgphvfMR0PVmoqKSSmFthkHt9iX2Nkp2gjaGMWJVeaoSNRICBgHlso4NTV3WOkH9mmKGPV3J+dtebUjtUaKSHdmBvcnKdXYebnYhsdG1TdW2cyZ2GlnlkaZtukYNroNTcY12OmUKEW22GenOKeId8dXNOUm+BlH7RjVq6YrVsa6KdWdDDYcCB1aVYWmyEc3WAfXOBf3Fib5KVWI1shGk2fZ6JindpYaZwhG6kjH2IWXGBfXKCiY19hnRccHSSjImOeJKtm4ZnlWKGi2mRgHh/bXmAgHNye36jgZCEgHhdaoNujI2CfXdtcWNuZF9gY394fW6Ah32WY2F3c3OUioWGeW5dbmyNiZRWi1ZkjUJco4BfRExmnIiBe4p+Y1htgHyWhn9xb2lXa3CPnq1/fVhcsGt2UFtWYVtIW3Z8bZF3X1thaGOChYN/fWBXanB3iGRaVmmFWUZY0spgaWRul2hUbXqDZV5xaHiGhop5dWpbamVke1BfY4mbgJORp9vExsOzoX5bbXB0dGtzeXqGhoR8fXRnbWZwbYzfzdz//syz',
    exit:'AAAAAKaUNktwnLq5ro2kvMe4rbWUgYSJqaemnqSRma+XooRgAACuWKLFxJrQcY6JhYd1dYKiq7O3sZSwwqipub2rp4t1dqqlAGG4xai5uIlcY6DLu7iZfnCChoqBaXN0amdOVENNYXmQkau1lLbEmMV2ZKSxvnapbWpkZ3RAfoWimJSjg4aEi3QvKox6UVNpp4yaali5iH8sOlqBmI+AlZ2RpM67q97YvdfLx87Cp6S4p2h/j2NwQbpPYHqEnqSEZqZveqhnfWFZS4dtRVVmdo14iXRcg2p3glUveWyfgpdlbFVoMSgtQC0vJUA7KDwtIilNQUxQN0xFP2xzb0gI0oFmhHBRUUpAKU5XXJJxJEpwdn54bEdLUmVpXko9RoKFfXDAsqOyf8jboeiYlHeWhtq5/+nV/8uX3+HznrqPrqeYrc2mvL2icOT7wcSbi7aoyuvNtbasj5fFqpekqa+ThImp25/Tq6qgcJWLO3R7bpFfloSVd2R3gIK5lFBcfn55WYSGo5iMW12JlGuMV65USqhvU1iCXVBkZXYXS0BIakttYVRpYVhCOl1IXGZfZl9c24GesKNoUXgiTDo+UE1ATzo0ShsbPjEVMypDTFNEYyd4YHGSZaRs7JOasoJUeHd0jFiUVmFrg4OrpoCWZXuRaFx8j5KQpcevlqWGbH6BwpygkYmBkY5hgZekhaWZ/4GMpXxce6+XfY+Ve/x8gHiYiFWXp4ungo9kd4d3qMK21aZ9wIaljKOGmZiel5mlgqhgxrNfVaOTXn2liXiGaILKgb2ckJqtq5W5lKCaqXRvZperf1SshXNJeZZVaHdyY4GSeKiPxsiWe22kkHKIZGS1n6OjmG9gR0lvvs5BX7FMY4ubiZSigZGNhHBKb2N0g4Rfd258epWcUH2EZDt3r8lkiYd4bm2YfWdvoKaOf1l9XWJ8cUUkQl+HkYLVgl92mI1mvY6AY5V1n3V9S3CLfIJuV6NSOURwXUtTOFuemoqQjV9xwKxopJ1Qa2tfmpZkfHOFZHOGgZGBjWmzcW2iOFF8fpN0WYBniOBmmIFpb1BIx9WIXGCUYpairnk2fZ/D4KpDgZKCy1moo2c1d6qOmF9HYjmFr6picnOaYrildGGLyce5uu3ck3JvUYWEp7puVauZqoFsUki4oF5Zb6uvnImAXpedc1W3l1+Ac6XyyZqAZHdmQFcxlqViP2melGZSZJG3q3yIhHtYWVVHVimAfm+CssZ9ibx1RCldt6FpUIF8Z1RnlJKAe7SkbE8iSzxPOk0zQkZeaKeqnZOogVGIoYxnOnqeUpiOq5mfhIyBUVg6Y4Cfbnl5ZhFYeJZ6nJ6Ek2BFu5hkU3d2a5CRroSjnn1qYXh2nnmot4aAXXtjgmN5rF21soh3oY1SXF5khbbA1IpzZkVChoesm7fF/7fOt5t1QDtVgqaNyIeij3I+YFx0qcGugoxlSEBuq66ztZF/ZnOU1s7Iv39EVVtefItwiGhDZ4qammOSgVVCT4/Ze2drfmqCiZ5WfnuCc4lsZ39cX2FufktKgY2fjlJiYmNxrP/IfWAbRVYpNjw8KzlIh4XlZIA9U3J3a09bdoeHc2NZbp6cq3ptZ05JgFB0eIZ2lVZwcIR7jY2HYz5afWdfYoR2YnicnYBxcDgsboBsbpGOtJdSbYhcf1lqjIpypohpWIRxenhuoq2ZaE85Ml+JrLKH8tmoe9LexqeakKZ9SztHk4uBVpd/ZXOkmIleM2Gdo87K/9qjnpqVk39Ol7LVu77Lw6NiOkpyUktveIKEYnSTrsyUqax2YicpMzE+LjZPTlZprKfCx7y+wKc5T0ijdXBql8TDupRsbGRKVi5QbY92lnVJg2JWWFJwe4dRuauDTEWMUpHA1ZByQjMuNFKRZ2qEimx2aWh/emxYRUgrGSZWanWkSUOFr6htaFIpUXRNb52fiomWsMh2lJpXvZ2ohnxqhndGEjtfRo2ilpFZWWd+lb+2rq+qnnR8adKl2V6toXGLobnH1HR+c3k1QayHakt/m6Ofr9KokJuJvM6RxK20tZ1akH3KsKXIt7ayj2dmOaluXnV/oL6joJG6s7SnttCjeIx3hX6nv/S/b5uawYZ3dFdeMpZIg2RaSVlLeUqLsoiPkajimImzx3pran2GhJeQaXNEYsh6LHR+b5h7bmhsL0lpd2VheIqOhH9qg39vkIZ3nntmMkJ2usOZJiB5raqhpImShYItOlJvnI+AXJO/qJN3lIGIa3FJO3aKzbRzILediYFpocTQtIV1Z0pQUHNpS2eGbEl1kISQXFc1mMKtoYKRGJmbkYiGhlulpJ+0jGdKUl50kZCLeopzi5l3bSxfqrutiXJXEJuAjZqXkpyypbKxt6RoM1uJrXp9inmbhmxlMnfKtpmchIJpDJaRqa16YXZriZmOjpaPiUBZaHSDiXt9cmZIc6yQlJd/lY10B5l6pnNugGqskHuQl7CzmFg6XWOChoVzalRgo46ii3d9qnx7mYiAjXqknpCkinVbcZaweYtRUHyLiH1wW1KCsIx9ZpWXfXJ1mH1hnHiGmpNifIOmfYacoah9Z2CBc4ZvVH+MgIaNnoh7cX6ChnOEaHWppoiznY6Ylat6kYiQfkhsfnxceH+ah3yXgWpxdoh1h2uJeW6orZ2Rp3V1dou+tpOOhmxjbmNsiJN+g5N5cWd0g3Z5b31pb3xfdGxtY15zanJjgJSTgnRXYmRqcoSWm4x/fm10b3CGbWFlh4t+kG58iW5NbWh7eXaFgX1YW2dvhoyDeXBte3x0h4yOhGp1ZZ6GaIJ4c3N5aHtkZ4GAd2JcXmNugnBxcnBxdn+HfXNnZV57kqRwbZJde2pKZWRlam90cX1eYHF1eX1ve253g352gnuC'
  };
  const colors={library:[145,136,140],restaurant:[130,107,89],exit:[148,115,73]};
  const prepared={};
  function pattern(kind) {
    if(prepared[kind])return prepared[kind];
    const raw=atob(maps[kind]);
    return prepared[kind]={
      pores:Float32Array.from(raw,v=>(v.charCodeAt(0)-128)/38),
      back:Float32Array.from(atob(folds[kind]),v=>(v.charCodeAt(0)-128)/146)
    };
  }

  let page,z,detail,group,radius,output,rgba;
  function reserve(w,h,n) {
    if(!page || page.canvas.width<w || z.length/page.canvas.width<h ||
       rgba.length<z.length*n) {
      const cols=Math.max(page?.canvas.width||0,Math.ceil(w/32)*32);
      const rows=Math.max(page?z.length/page.canvas.width:0,Math.ceil(h/32)*32);
      z=new Float32Array(cols*rows);
      detail=new Float32Array(z.length);
      radius=new Float32Array(z.length);
      group=new Uint8Array(z.length);
      page=makeSurface(cols,rows*Math.max(9,n));
      output=page.createImageData(page.canvas.width,page.canvas.height);
      rgba=new Uint32Array(output.data.buffer);
    }
    const size=page.canvas.width*h;
    z.fill(-9999,0,size);
    rgba.fill(0,0,size*n);
    return page.canvas.width;
  }

  const index=(a,b)=>((a|0)&31)+(((b|0)&31)<<5);
  // Build each anatomical curve from short tapered segments. A pixel is
  // covered by a sphere moving on the segment. Solve for the foremost
  // point of that sweep even when looking straight down the forearm.
  function sweep(width,A,B,material,id,u0,u1) {
    const dx=B.x-A.x,dy=B.y-A.y,dz=B.z-A.z,dr=B.r-A.r;
    const x0=Math.floor(Math.min(A.x-A.r,B.x-B.r));
    const x1=Math.ceil(Math.max(A.x+A.r,B.x+B.r));
    const y0=Math.floor(Math.min(A.y-A.r,B.y-B.r));
    const y1=Math.ceil(Math.max(A.y+A.r,B.y+B.r));
    const xy=dx*dx+dy*dy,span=xy-dr*dr;
    const inv=1/Math.max(.0001,span);
    const tilt=dz/Math.sqrt(Math.max(.0001,span+dz*dz));
    const invLen=1/Math.sqrt(Math.max(xy,.01));
    const spined=id===0,phase=id*137;
    for(let y=y0;y<=y1;y++) {
      const py=y+.5-A.y;
      const diff=A.r*A.r-py*py;
      for(let x=x0;x<=x1;x++) {
        const px=x+.5-A.x;
        let d=diff-px*px,t;
        const dp=px*dx+py*dy+A.r*dr;
        if(span>.0001) {
          const m=dp*inv;
          const wide=d+dp*m;
          if(wide<=0)continue;
          t=Math.max(0,Math.min(1,m+tilt*Math.sqrt(wide*inv)));
        }else{
          const last=d+2*dp-span;
          if(d<=0&&last<=0)continue;
          t=d<=0||(last>0&&dz+Math.sqrt(last)>Math.sqrt(d))?1:0;
        }
        d+=t*(2*dp-span*t);
        if(d<=0)continue;
        const front=Math.sqrt(d),r=A.r+dr*t;
        const depth=A.z+t*dz+front;
        const pos=y*width+x,dist=depth-z[pos];
        const edge=Math.min(r,radius[pos]);
        const k=edge*(group[pos]===id?.495:group[pos]===0||spined?.74:.19);
        if(dist < -k)continue;
        // Skin follows arc length along the bone. Two scales break up the
        // repetition of the small texture on a large, moving creature.
        const side=(px*dy-py*dx)*invLen;
        const u=side*1.27+phase;
        const v=u0+(u1-u0)*t+1.31*((px*dx+py*dy-xy*t)*invLen)+front*.46;
        const speckle=material[index(u,v)]+.54*material[index(v*.49,u*.54)];
        const tex=speckle*.132-.055*(1-front/r);
        const w=k>.001?Math.max(0,1-Math.abs(dist)/k):0;
        if(dist>=0){
          z[pos]=depth+.25*k*w*w;
          radius[pos]=r;
          group[pos]=id;
          detail[pos]=tex+.5*w*(detail[pos]-tex);
        }else{
          z[pos]+=.25*k*w*w;
          detail[pos]+=.5*w*(tex-detail[pos]);
        }
      }
    }
  }

  function skin(kind,space) {
    const {pores,back}=pattern(kind);
    const knots=[],strips=[];
    // One sample per retro texel. Use the same scale as the destination
    // canvas to keep the player's clothing, face and body on the same grid.
    const matrix=space.ctx.getTransform();
    const scale=Math.min(.38,Math.max(.155,Math.hypot(matrix.a,matrix.b)));
    let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;
    function strand(id,points,widths,offset=0) {
      let prev=null,t=offset;
      for(let i=0;i<points.length;i++){
        const p=space.project(points[i]),r=widths[i]*p.k*scale;
        const v={x:p.x*scale,y:p.y*scale,z:p.z*scale,r};
        x0=Math.min(x0,v.x-r);x1=Math.max(x1,v.x+r);
        y0=Math.min(y0,v.y-r);y1=Math.max(y1,v.y+r);
        knots.push(v);
        if(prev) {
          const next=t+Math.hypot(v.x-prev.x,v.y-prev.y,v.z-prev.z)*1.6;
          strips.push([prev,v,id,t,next]);t=next;
        }
        prev=v;
      }
    }

    function draw(layers) {
      const {ctx}=space;
      x0=Math.floor(x0)-3;y0=Math.floor(y0)-3;
      const w=Math.ceil(x1)-x0+4,h=Math.ceil(y1)-y0+4;
      const stride=reserve(w,h,layers.length+1);
      for(const v of knots){v.x-=x0;v.y-=y0;}
      for(const [a,b,id,start,end] of strips)sweep(stride,a,b,pores,id,start,end);

      const cuts=layers.map(v=>v.depth*scale);
      const used=new Uint8Array(cuts.length+1);
      const [red,green,blue]=colors[kind];
      // Arc and width of the projected spine, from sternum to sacrum.
      const shoulder=knots[0],base=knots[3];
      const dx=base.x-shoulder.x,dy=base.y-shoulder.y;
      const span=Math.max(1,Math.hypot(dx,dy)),ux=dx/span,uy=dy/span;
      const band=stride*h;
      for(let y=1;y<h-1;y++)for(let x=1,i=y*stride+1;x<w-1;x++,i++) {
        const p=z[i];if(p<-9900)continue;
        const l=z[i-1],r=z[i+1],a=z[i-stride],b=z[i+stride];
        const nx=Math.max(-3.2,Math.min(3.2,(l-r)*.5));
        const ny=Math.max(-3.2,Math.min(3.2,(a-b)*.5));
        const inv=1/Math.sqrt(1+nx*nx+ny*ny);
        const key=(.68-.34*nx-.65*ny)*inv;
        const bright=Math.max(0,(.86-.23*nx-.39*ny)*inv);
        const rim=(1-inv)*Math.max(0,-ny*.5+nx*.26);
        const hollow=Math.min(1,Math.max(0,(l+r+a+b-4*p)*.45));
        const px=x-shoulder.x,py=y-shoulder.y;
        const u=(px*uy-py*ux)/shoulder.r;
        const v=px*ux+py*uy;
        const U=Math.max(0,Math.min(35,18+17*u))|0;
        const V=Math.max(0,Math.min(59,24+29*v/span))|0;
        const border=Math.min(1,U*.28,(35-U)*.28,V*.17,(59-V)*.11);
        const relief=group[i]===0?back[U+36*V]*border:0;
        const fleck=pores[index(93+px*1.9+(p-shoulder.z)*.73,213+py*2.2-(p-shoulder.z)*.48)];
        const occ=Math.max(0,Math.min(.18,(a-p-2)*.037))+
          Math.max(0,Math.min(.12,(l-p-2)*.029));
        const light=.41+.62*key+.24*bright**12+.088*rim-.16*hollow-occ;
        const pigment=.958+.58*detail[i]+.054*fleck+.66*relief;
        // Keratin at the end of a hooked claw catches the overhead light.
        const nail=group[i]>=5 && group[i]<=8?.29+.42*bright**6:0;
        const shade=Math.max(.09,light*pigment+nail+.105*Math.max(-1,Math.min(.6,p*.022))+.019*fleck);
        const depth=p-.69*radius[i];
        let layer=0;while(layer<cuts.length&&cuts[layer]<depth)layer++;
        used[layer]=1;
        rgba[band*layer+i]=0xff000000 | (Math.min(255,red*shade)|0) |
          (Math.min(255,green*shade)<<8) | (Math.min(255,blue*shade)<<16);
      }
      // Insert the eyes, hands, feet and captured player at their own
      // depths. A wrist can pass in front of the face while the elbow
      // remains behind it. Upload only the small on-screen rectangle.
      page.putImageData(output,0,0,0,0,w,h*used.length);
      for(let i=0;i<used.length;i++) {
        if(used[i])ctx.drawImage(page.canvas,0,h*i,w,h,x0/scale,y0/scale,w/scale,h/scale);
        if(i<layers.length)layers[i].draw(ctx);
      }
    }
    return {strand,draw};
  }
  return skin;
})();
