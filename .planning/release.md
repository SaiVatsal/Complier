# Signed release work
- Check the existing signer and context. Keep production keys outside the source tree.
- Pin the Android identity and verify both formats with independent signing and packaging tools.
- Exercise release APK and bundle-generated splits on a clean API 35 emulator without a debug bridge in the app.
- Check the Windows signing environment and provide a verified internal release when publisher credentials are unavailable.
- Harden external deployment, check workflows and rerun the regression suite.
- Rebuild checksums, documentation, source archive and reports without private material.
