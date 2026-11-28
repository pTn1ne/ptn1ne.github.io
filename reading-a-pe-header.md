---
title: Reading a PE header
date: "2026-11-28"
type: Blog
tags: [Reverse engineering, Windows]
description: A quick reference for identifying the architecture and entry point of a Windows executable.
---

The Portable Executable header gives you a starting point for static analysis. It describes the target architecture, the preferred image base, and how the loader maps sections into memory.

## Start with the signatures

A PE file usually begins with the DOS signature `MZ`. The four-byte little-endian value at offset `0x3c` points to the PE signature, `50 45 00 00`. Check that the offset and the fields you plan to read fall within the file.

## Record the right addresses

The COFF `Machine` field identifies the target architecture. The optional header's `AddressOfEntryPoint` is a relative virtual address (RVA). Adding that RVA to the loaded image base gives the entry point's virtual address. To find bytes on disk, use the section table to map the RVA to a file offset and check that the result lies within the section's file-backed data.

| Field | What to record |
| --- | --- |
| Machine | The executable's target architecture |
| ImageBase | The preferred virtual address for the image |
| AddressOfEntryPoint | The entry point RVA |
| Section table | The relationship between file offsets and RVAs |

## Keep the raw values

Write down both the value and its address type. A note like `entry RVA = 0x1000` is easier to compare across tools than an unqualified address.
