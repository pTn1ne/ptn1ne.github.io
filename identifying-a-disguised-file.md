---
title: "Forensics mini-lab: a PNG in disguise"
date: "2026-11-27"
type: Writeup
tags: [Forensics, File formats]
description: Identify a renamed file by reading its signature and checking its image header.
---

This sample writeup uses a local exercise. Take a PNG you own, make a copy, and name it `evidence.bin`.

## Inspect the header

PowerShell's `Format-Hex` lets you inspect a small slice of the file.

```powershell
Format-Hex -Path ./evidence.bin -Count 32
```

The first eight bytes should match the PNG signature.

```text
89 50 4E 47 0D 0A 1A 0A
```

Immediately after the signature, look for a four-byte chunk length followed by `IHDR`. The first eight data bytes of that chunk hold the image width and height as big-endian integers.

## Confirm the result

Open a separate copy with a local image viewer. The signature and the image header support a PNG identification, and a successful decode is a useful additional check. Record the observed bytes, the reported dimensions, and the tool you used.
