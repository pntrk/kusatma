# Karakter modelleri ve animasyonlar

Bu klasördeki insan modelleri (`*.low.glb`, `*.mid.glb`) ve hareket yakalama
animasyonları (`anims/`) **Microsoft Rocketbox** kitaplığından gelir
(<https://github.com/microsoft/Microsoft-Rocketbox>). Lisans: MIT,
Copyright (c) 2020 Microsoft. Lisans metni değiştirilmeden
[LICENSE-ROCKETBOX.md](LICENSE-ROCKETBOX.md) dosyasında duruyor.

glTF'e dönüştürülmüş, sıkıştırılmış sürümler `ch-bas/rocketbox-threejs`
v0.1.3 sürümünden alındı (<https://github.com/ch-bas/rocketbox-threejs>,
MIT, Copyright (c) 2026 bassem chagra; lisans metni
[LICENSE-CONVERTER.md](LICENSE-CONVERTER.md)).

`anims/` içindeki iki dosya, aynı projenin dönüştürme hattıyla (`pipeline/download-anims.mjs`
ve `pipeline/build-anims.mjs`, Blender 5.3.1) yeniden üretildi: 25 hazır klibe gece görevleri için
12 klip eklendi. Eklenen Rocketbox kayıtları (kaynak → oyundaki ad): `run_neutral_01` → `run`,
`run_injured` → `run_injured`, `walk_bruised` → `limp`, `walk_slow_01` → `sneak_walk`,
`crouch_in` / `crouch_idle` / `crouch_out` → aynı adlar, `crouch_gestic` → `crouch_search`,
`work_mid` → `search_mid`, `listen_door` → `listen_door`, `try_door_inwards` → `try_door`,
`idle_nervous_01` → `idle_nervous`. Kaynak: Microsoft Rocketbox, commit
`0943055db6ec570bcef9f2c8b41c9e5467c808f9` (MIT).

Kaynak makale:

> Gonzalez-Franco M, et al. (2020). *The Rocketbox Library and the Utility of
> Freely Available Rigged Avatars.* Frontiers in Virtual Reality 1:561558.
> doi:10.3389/frvir.2020.561558

Kuşatma, Microsoft ile bağlantılı değildir ve Microsoft tarafından
desteklenmez.

Aşçı ve doktor modelleri savaş ortamına uygun giysili olanlarla değiştirildi ve aynı hatla
(`pipeline/build.mjs`, Blender 5.3.1) dönüştürüldü: `Female_Adult_07` (deri ceket, kot, bot) ve
`Medical_Female_03` (ambulans tulumu). Eski `Female_Adult_11` (elbise) ve `Medical_Female_02` kaldırıldı.
