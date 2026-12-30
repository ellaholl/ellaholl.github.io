---
draft: true
title: Bopz: A Music App for Up-and-Coming Artists
category: coding
date: 2023-04-20
summary: A class project where my team built a working music-platform prototype to learn how a database, a REST API and a front end fit together.
skills: python, sql, docker, git-github
tags: rest-api, databases, flask, mysql, docker, team-project
role: Back-end developer (team project)
tools: Python, Flask, MySQL, Docker Compose, Appsmith, Thunder Client
cover: linear-gradient(135deg,#2a0f3d,#7a2a8c 55%,#ff8fb1)
label: Bopz
repo: https://github.com/ellaholl/BopzApp_FlaskComponent
demo: https://drive.google.com/file/d/1UoGshQdZ1_WZqwWJ92t4zpu93OE7UlTr/view
---

## Background

Bopz was a team project for a databases course in spring 2023. The assignment was to design a database from scratch and build a full stack around it, so we picked a domain we'd enjoy: a music platform built around discovering newer artists rather than the same few big names.

Bopz is a prototype, not a Spotify competitor. It doesn't try to stream music at scale. Its job was to give us a realistic product to practice the technologies on, and to make every layer actually work together from the database to the screen. The app has two kinds of users:

- **Listeners** create playlists and add, remove and reorder songs in them.
- **Artists** manage their albums and songs and see how their music is being played.

The whole app runs as three Docker containers started with one `docker compose up`: a MySQL 8 database, a Python Flask REST API and a local Appsmith server for the interface. The database has 14 tables covering artists, albums, songs, genres, listeners, plays, playlists, subscriptions and artist payments.

## What I built

I worked mainly on the Flask API and its tests.

- **API design.** The API is split into three Flask blueprints: one for listeners, one for artists and one for songs. Songs get their own blueprint because both kinds of users touch them, so they sit in the middle. Each user blueprint has GET, POST, PUT and DELETE routes, 27 routes in total.
- **SQL queries.** I wrote many of the queries behind those routes, like playlist management for listeners and song and album statistics for artists.
- **Testing.** I wrote the Thunder Client test suite. Every route has at least one test, and routes that take arguments have two. GET tests check for a 200 status, and the others check for a success response.

## Takeaways

- **Design the data model first.** Most of our API decisions came straight from the schema. When a table was right, its routes were easy to write. When it wasn't, the problem showed up in several routes at once.
- **Containers make teamwork easier.** With Docker Compose, everyone ran the same database and API with one command, so "works on my machine" problems mostly disappeared.
- **Tests are a contract between the back end and the front end.** Writing a test for every route gave the people building the Appsmith screens a reliable list of what each route does and returns.
- **Shared resources need ownership.** Splitting the work by blueprint let us work in parallel. The songs blueprint, which everyone needed, took the most coordination.
