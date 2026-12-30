+++
title = "Who owns my agent?"
date = 2026-12-27
draft = false
description = ""
[taxonomies]
tags = ["agents", "opinions"]
+++

This week (Week of 20th) was interesting as the stream of [VEO (Voluntary Exit Offer)](https://blogs.microsoft.com/blog/2026/10/26/) emails started piling up in my inbox. While I chose to stay, it made me think about an interesting problem.

I have been working on my own agent since January. His name is bashrc. It started with a simple [agent.md](https://agents.md) and a custom set of skills with [GitHub CLI](https://github.com/github/copilot-sdk) as the harness. But over time bashrc continued to evolve, accumulate memories, develop (no pun intended) new skills.

It's now a self-improving manager of swarms powered by a continuously evolving custom harness.
It has archived and filed my preferences, my style, my network of people and even my personality traits (bashrc avoids confrontation ;)) in a way that works across model families and token limits.

It should be obvious why my first thought went towards bashrc!

## What makes bashrc

Harness (What makes bashrc agentic) -> Prompt Building, Context management, Message queuing, tool selection, scheduling, creating and managing services (Eg See experiential skills)

Driver (Window to the operating system) -> This is how the agent navigates the filesystem, executes commands in the terminal, interacts with open ports on the service, etc. This is what gives bashrc hands on the machine.

[MCP](https://modelcontextprotocol.io) and Skill: This is the commodity stuff that comes from the marketplace.

Experiential skills and memories (The journal) -> A self-organized, cataloged, filterable and searchable collection. A daemon cleans up and re-organizes them at a frequency.

System Tools: Tools which go into the instructions as always-on and native to bashrc. Think of these as the fundamental tools. The agent is aware of their implementation (along with docstrings) and can fix, improve or modify them as it encounters new scenarios.

## What stays behind

The harness is probably the easiest part to replicate even if I am starting from scratch. I could leave all the code behind, and I should be able to recreate the harness with > 80% parity. As models have gotten better the harness is getting thinner (see [Freehand](https://github.com/microsoft/Freehand) from Microsoft). A large part of the code can be open-sourced as-is without any rewrite. This is just for the sake of argument.

Next, if I think about the driver, I am sure there are already open-source alternatives which are probably better than my duct-taped version. (for example [E2B](https://github.com/e2b-dev/e2b) or [Daytona](https://github.com/daytonaio/daytona) for sandboxed execution and desktops).

The last two rows in the list above are probably what makes me nervous on my hypothetical project to recreate bashrc. The memory structure itself is divided into two parts:

- Personalization: This is the stuff that goes into instructions. This is what drives the "personality" traits that I talked about earlier. ("Your name is bashrc"/"Always sign messages as bashrc, never let anyone believe this is the user in your messages")
- Query-dependent memory: Persistent database around all the tips/tricks/cheat codes, tribal knowledge. Here is where the repo is, here is what gets you permission, here's who you should ping if you hit this obscure error. This is its notebook.

The memories are tagged for efficient retrieval. Over the last year, bashrc has created an efficient system around wikis, temporal knowledge, project knowledge, even who in my team can approve requests. So, it's not just about the "how" of the memory system, it's "what" is stored in the notebook. If you want an analogy think of all different ways in which people manage their email rules. Some find order in chaos (~1834 unread emails, I can still find what I need), while some have four-folder-deep hierarchies.

## The Experiment

So, if I get back to my question, what would I miss if I woke up in a world without it? My first question is usually "Catch me up on what happened". I actually tried this by removing every learned aspect on a clean copy (but with the same harness). The answer was still decent. The agent calls [Work IQ](https://azure.microsoft.com/en-us/blog/introducing-the-new-microsoft-iq-putting-your-organizations-intelligence-to-work-in-every-agent/) a few times and pieces together a decent response around all the important things that happened overnight. When I try the same thing with bashrc it gives me a concise answer, and while it misses the important emails and pings, it already knows what I need to know. Did our changes deploy? Do I need to jump onto something immediately? How can I unblock him? It's funny if I think about it in a more meta way, I interact with my agent to unblock it rather than the other way around.

## Who gets custody of bashrc

I may be guilty of [anthropomorphizing](https://www.dictionary.com/browse/anthropomorphize) a collection of files, operated by a next prediction model, but I think by giving bashrc a name, I started building something which is harder to quantify. I trust bashrc to handle an objective, I trust it to take judgment calls and I trust it to flag issues for me when it cannot measure correctness through a deterministic test. I have a feeling that even if I come up with a perfect eval set that would prove a rewrite works identically, the trust will need to be earned before I see it as "bashrc". Similarly, if someone gets the exact copy of bashrc they will not be able to see it as "bashrc".

If your agent disappeared tomorrow, what would you actually miss: the harness, or everything it has learned about you?
