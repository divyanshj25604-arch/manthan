/**
 * Curated sources.
 *   kind   video | audio | read
 *   q      editorial quality prior, 0..1. This is my judgement, and only a starting point:
 *          the ranker moves away from it as you finish or reject things.
 *   life   days until a new piece loses half its freshness
 *   mins   typical length, used until the real duration is known
 *   yt     channel id (UC…) or @handle. Handles are resolved to ids on the device.
 *   feed   RSS/Atom address. `apple` is the Apple Podcasts id, used when there is no feed or it has moved.
 *   on     false = shipped but switched off by default
 *   paid   some pieces need a subscription
 */
const S = (id, name, kind, topics, q, life, mins, rest) => ({ id, name, kind, topics: topics.split(' '), q, life, mins, ...rest });
const v = 'video', a = 'audio', r = 'read';

export const SOURCES = [
  // India: business, money, journalism
  S('ken', 'The Ken', r, 'business india', 0.97, 6, 12, { feed: 'https://the-ken.com/feed/', paid: true, note: 'One deeply reported Indian business story a day' }),
  S('daybreak', 'Daybreak by The Ken', a, 'business india', 0.9, 6, 14, { apple: 1658118308, note: 'The Ken’s newsroom, one story each weekday' }),
  S('nikhil', 'Nikhil Kamath', v, 'business finance', 0.92, 45, 90, { yt: 'UCnC8SAZzQiBGYVSKZ_S3y4Q', note: 'WTF: long conversations with builders and investors' }),
  S('varsity', 'Zerodha Varsity', v, 'finance', 0.95, 60, 12, { yt: 'UCQXwgooTlP6tk2a-u6vgyUA', note: 'Markets taught properly, without tips' }),
  S('dailybrief', 'The Daily Brief by Zerodha', r, 'finance business india', 0.93, 3, 9, { feed: 'https://thedailybrief.zerodha.com/feed', note: 'Two or three market stories, explained' }),
  S('dailybriefpod', 'The Daily Brief podcast', a, 'finance business india', 0.9, 3, 20, { feed: 'https://feeds.simplecast.com/1H1JSMd0', apple: 1754694834, on: false, note: 'The same brief, to listen to' }),
  S('chatter', 'Aftermarket Report', r, 'finance', 0.74, 1.5, 5, { feed: 'https://aftermarketreport.zerodha.com/feed', on: false, note: 'What moved Indian markets today' }),
  S('finshots', 'Finshots', r, 'finance india business', 0.88, 4, 4, { feed: 'https://finshots.in/archive/rss/', note: 'One story in under four minutes' }),
  S('thinkschool', 'Think School', v, 'strategy business india', 0.82, 25, 18, { yt: 'UCKZozRVHRYsYHGEyNKuhhdA', note: 'Business and geopolitics case studies' }),
  S('samdish', 'Unfiltered by Samdish', v, 'india', 0.86, 30, 60, { yt: 'UCOtQWL2z-tFbI-mgy_Rpdgg', hi: true, note: 'Ground reporting and unscripted political interviews' }),
  S('seenunseen', 'The Seen and the Unseen', a, 'india self', 0.93, 60, 180, { apple: 1190896090, note: 'Amit Varma’s very long, very good conversations' }),
  S('core', 'The Core Report', a, 'business finance india', 0.8, 2, 25, { apple: 1687446175, note: 'Govindraj Ethiraj on business and the economy' }),
  S('paisa', 'Paisa Vaisa', a, 'finance', 0.78, 30, 40, { apple: 1239293215, on: false, note: 'Personal finance interviews with Anupam Gupta' }),
  S('capitalmind', 'Capitalmind', r, 'finance', 0.86, 14, 8, { feed: 'https://www.capitalmind.in/feed/', note: 'Data-first writing on Indian investing' }),
  S('newslaundry', 'Newslaundry', r, 'india', 0.82, 4, 8, { feed: 'https://www.newslaundry.com/stories.rss', paid: true, on: false, note: 'Reader-funded reporting and media criticism' }),
  S('restofworld', 'Rest of World', r, 'india business', 0.88, 10, 9, { feed: 'https://restofworld.org/feed/latest', note: 'Technology outside the West' }),

  // AI
  S('karpathy', 'Andrej Karpathy', v, 'ai', 0.99, 240, 90, { yt: '@AndrejKarpathy', note: 'Rare uploads, all of them worth it' }),
  S('3b1b', '3Blue1Brown', v, 'ai self', 0.98, 200, 25, { yt: '@3blue1brown', note: 'Mathematics you can see' }),
  S('dwarkesh', 'Dwarkesh Podcast', a, 'ai business', 0.94, 40, 110, { feed: 'https://api.substack.com/feed/podcast/69345.rss', apple: 1516093381, note: 'The best-prepared interviewer in AI' }),
  S('latentspace', 'Latent Space', a, 'ai systems', 0.9, 25, 70, { feed: 'https://api.substack.com/feed/podcast/1084089.rss', apple: 1674008350, note: 'For people who build with models' }),
  S('willison', 'Simon Willison', r, 'ai systems', 0.93, 5, 5, { feed: 'https://simonwillison.net/atom/entries/', note: 'Hands-on notes on what the new models really do' }),
  S('mollick', 'One Useful Thing', r, 'ai self', 0.92, 25, 9, { feed: 'https://www.oneusefulthing.org/feed', note: 'Ethan Mollick on working with AI' }),
  S('raschka', 'Ahead of AI', r, 'ai', 0.93, 45, 25, { feed: 'https://magazine.sebastianraschka.com/feed', note: 'Model architectures, explained from the code up' }),
  S('interconnects', 'Interconnects', r, 'ai', 0.88, 14, 9, { feed: 'https://www.interconnects.ai/feed', note: 'Nathan Lambert on training and open models' }),
  S('importai', 'Import AI', r, 'ai', 0.87, 10, 12, { feed: 'https://importai.substack.com/feed', note: 'Jack Clark’s weekly research digest' }),
  S('anthropic', 'Anthropic Engineering', r, 'ai systems', 0.92, 45, 12, { feed: 'https://raw.githubusercontent.com/Olshansk/rss-feeds/main/feeds/feed_anthropic_engineering.xml', note: 'Building agents in practice' }),
  S('batch', 'The Batch', r, 'ai', 0.85, 8, 8, { feed: 'https://raw.githubusercontent.com/Olshansk/rss-feeds/main/feeds/feed_the_batch.xml', note: 'Andrew Ng’s weekly letter' }),
  S('lilian', 'Lil’Log', r, 'ai', 0.97, 200, 30, { feed: 'https://lilianweng.github.io/index.xml', note: 'Lilian Weng’s research surveys' }),
  S('eugene', 'Eugene Yan', r, 'ai product', 0.92, 90, 15, { feed: 'https://eugeneyan.com/rss/', note: 'Machine learning that survives production' }),
  S('chip', 'Chip Huyen', r, 'ai systems', 0.94, 150, 20, { feed: 'https://huyenchip.com/feed.xml', note: 'AI engineering, written like a textbook' }),
  S('hf', 'Hugging Face', r, 'ai', 0.78, 7, 10, { feed: 'https://huggingface.co/blog/feed.xml', on: false, note: 'Open models and tooling' }),
  S('aidotengineer', 'AI Engineer', v, 'ai systems', 0.84, 40, 20, { yt: '@aiDotEngineer', note: 'Conference talks from working teams' }),
  S('nopriors', 'No Priors', a, 'ai business', 0.83, 25, 40, { feed: 'https://feeds.megaphone.fm/nopriors', apple: 1668002688, note: 'AI founders and researchers' }),

  // Systems
  S('bytebytego', 'ByteByteGo', r, 'systems', 0.9, 25, 10, { feed: 'https://blog.bytebytego.com/feed', note: 'System design in clear pictures' }),
  S('bbgyt', 'ByteByteGo videos', v, 'systems', 0.86, 90, 7, { yt: '@ByteByteGo', note: 'Short animated explainers' }),
  S('pragmatic', 'The Pragmatic Engineer', r, 'systems product', 0.94, 12, 14, { feed: 'https://newsletter.pragmaticengineer.com/feed', paid: true, note: 'How strong engineering teams really work' }),
  S('algomaster', 'AlgoMaster', r, 'systems', 0.82, 40, 9, { feed: 'https://blog.algomaster.io/feed', note: 'Interview-ready system design' }),
  S('gkcs', 'Gaurav Sen', v, 'systems', 0.84, 90, 15, { yt: '@gkcs', note: 'System design from first principles' }),
  S('netflix', 'Netflix Tech Blog', r, 'systems ai', 0.88, 25, 12, { feed: 'https://netflixtechblog.com/feed', note: 'Scale problems and their fixes' }),
  S('discord', 'Discord Engineering', r, 'systems', 0.84, 40, 10, { feed: 'https://discord.com/blog/rss.xml', strict: true, note: 'Real-time systems at scale' }),
  S('cloudflare', 'Cloudflare', r, 'systems', 0.85, 10, 11, { feed: 'https://blog.cloudflare.com/rss/', note: 'Networks, and excellent post-mortems' }),
  S('stripe', 'Stripe', r, 'systems business', 0.84, 40, 10, { feed: 'https://stripe.com/blog/feed.rss', note: 'Payments and API design' }),
  S('meta', 'Engineering at Meta', r, 'systems ai', 0.82, 25, 9, { feed: 'https://engineering.fb.com/feed/', note: 'Infrastructure at the largest scale' }),
  S('airbnb', 'Airbnb Engineering', r, 'systems', 0.82, 40, 11, { feed: 'https://medium.com/feed/airbnb-engineering', on: false, note: 'Data, payments and front-end' }),
  S('swiggy', 'Swiggy Bytes', r, 'systems india', 0.8, 40, 9, { feed: 'https://bytes.swiggy.com/feed', note: 'Engineering behind Indian delivery' }),
  S('fowler', 'Martin Fowler', r, 'systems', 0.9, 40, 12, { feed: 'https://martinfowler.com/feed.atom', note: 'Software design, thought through' }),
  S('danluu', 'Dan Luu', r, 'systems self', 0.94, 200, 20, { feed: 'https://danluu.com/atom.xml', note: 'Measured, contrarian, careful' }),
  S('lethain', 'Irrational Exuberance', r, 'systems strategy', 0.88, 40, 8, { feed: 'https://lethain.com/feeds/', note: 'Will Larson on engineering leadership' }),

  // Product and design
  S('lenny', 'Lenny’s Podcast', a, 'product business', 0.93, 40, 80, { feed: 'https://api.substack.com/feed/podcast/10845.rss', apple: 1627920305, note: 'Product leaders on how they work' }),
  S('lennyread', 'Lenny’s Newsletter', r, 'product', 0.92, 20, 12, { feed: 'https://www.lennysnewsletter.com/feed', paid: true, note: 'Benchmarks and playbooks for product' }),
  S('svpg', 'Silicon Valley Product Group', r, 'product strategy', 0.92, 90, 8, { feed: 'https://www.svpg.com/feed/', note: 'Marty Cagan on product teams' }),
  S('aakash', 'Product Growth', r, 'product', 0.8, 15, 14, { feed: 'https://www.news.aakashg.com/feed', paid: true, note: 'Product breakdowns and PM careers' }),
  S('producttalk', 'Product Talk', r, 'product', 0.85, 40, 10, { feed: 'https://www.producttalk.org/feed/', note: 'Teresa Torres on discovery' }),
  S('verna', 'Elena Verna', r, 'product', 0.86, 25, 8, { feed: 'https://www.elenaverna.com/feed', note: 'Growth without the folklore' }),
  S('nng', 'Nielsen Norman Group', r, 'design', 0.92, 60, 8, { feed: 'https://www.nngroup.com/feed/rss/', note: 'Usability research since 1998' }),
  S('nngyt', 'NN/g videos', v, 'design', 0.85, 90, 4, { yt: '@NNgroup', note: 'One UX idea in a few minutes' }),
  S('smashing', 'Smashing Magazine', r, 'design', 0.8, 20, 12, { feed: 'https://www.smashingmagazine.com/feed/', note: 'Craft for interface builders' }),
  S('uxc', 'UX Collective', r, 'design', 0.72, 14, 7, { feed: 'https://uxdesign.cc/feed', on: false, note: 'Many voices, uneven, sometimes great' }),

  // Strategy and business
  S('stratechery', 'Stratechery', r, 'strategy business', 0.97, 10, 14, { feed: 'https://stratechery.com/feed/', paid: true, note: 'Ben Thompson on how technology firms win' }),
  S('acquired', 'Acquired', a, 'strategy business', 0.97, 120, 200, { feed: 'https://feeds.transistor.fm/acquired', apple: 1050462261, note: 'The full story of great companies' }),
  S('commoncog', 'Commoncog', r, 'strategy self', 0.93, 60, 15, { feed: 'https://commoncog.com/blog/rss/', paid: true, note: 'How business expertise is really built' }),
  S('notboring', 'Not Boring', r, 'strategy business', 0.83, 20, 20, { feed: 'https://www.notboring.co/feed', note: 'Optimistic deep dives on companies' }),
  S('evans', 'Benedict Evans', r, 'strategy ai', 0.93, 60, 9, { feed: 'https://www.ben-evans.com/benedictevans?format=rss', note: 'Essays on what technology changes next' }),
  S('ilb', 'Invest Like the Best', a, 'strategy finance', 0.9, 40, 75, { feed: 'https://feeds.megaphone.fm/CLS2859450455', apple: 1154105909, note: 'Investors and operators, in depth' }),
  S('founders', 'Founders', a, 'business self', 0.88, 90, 60, { apple: 1141877104, note: 'Lessons from biographies of builders' }),
  S('ideacast', 'HBR IdeaCast', a, 'strategy self', 0.84, 30, 28, { apple: 152022135, note: 'Management research in half an hour' }),
  S('20vc', '20VC', a, 'business', 0.78, 15, 60, { feed: 'https://thetwentyminutevc.libsyn.com/rss', apple: 958230465, on: false, note: 'Venture capital interviews' }),
  S('yc', 'Y Combinator', v, 'business product ai', 0.87, 40, 30, { yt: '@ycombinator', note: 'Practical startup advice' }),
  S('firstround', 'First Round Review', r, 'product business', 0.91, 50, 18, { feed: 'https://review.firstround.com/rss/', note: 'Tactics from people who did it' }),
  S('hbs', 'Steve Blank', r, 'strategy business', 0.84, 50, 9, { feed: 'https://steveblank.com/feed/', on: false, note: 'The lean startup’s teacher' }),

  // Money
  S('damodaran', 'Aswath Damodaran', v, 'finance strategy', 0.95, 90, 30, { yt: '@AswathDamodaranonValuation', note: 'Valuation from the professor himself' }),
  S('damoblog', 'Musings on Markets', r, 'finance strategy', 0.94, 60, 20, { feed: 'https://aswathdamodaran.blogspot.com/feeds/posts/default?alt=rss', note: 'Damodaran’s written valuations' }),
  S('housel', 'Morgan Housel', a, 'finance self', 0.9, 60, 15, { apple: 1675310669, note: 'Short episodes on money and behaviour' }),
  S('netinterest', 'Net Interest', r, 'finance', 0.88, 20, 12, { feed: 'https://www.netinterest.co/feed', paid: true, note: 'Banks and fintech, from an ex-hedge-fund partner' }),
  S('oddlots', 'Odd Lots', a, 'finance', 0.88, 14, 45, { feed: 'https://www.omnycontent.com/d/playlist/e73c998e-6e60-432f-8610-ae210140c5b1/8a94442e-5a74-4fa2-8b8d-ae27003a8d6b/982f5071-765c-403d-969d-ae27003a8d83/podcast.rss', apple: 1056200096, note: 'How strange corners of markets work' }),
  S('planetmoney', 'Planet Money', a, 'finance', 0.88, 40, 25, { feed: 'https://feeds.npr.org/510289/podcast.xml', note: 'Economics as good stories' }),
  S('benfelix', 'Ben Felix', v, 'finance', 0.9, 90, 15, { yt: '@BenFelixCSI', note: 'Evidence-based investing' }),

  // Mind and craft
  S('pg', 'Paul Graham', r, 'business self', 0.96, 200, 12, { feed: 'https://raw.githubusercontent.com/Olshansk/rss-feeds/main/feeds/feed_paulgraham.xml', note: 'Essays on startups and thinking' }),
  S('newport', 'Cal Newport', r, 'self', 0.87, 25, 6, { feed: 'https://calnewport.com/feed/', note: 'Depth in a distracted world' }),
  S('deepq', 'Deep Questions', a, 'self', 0.84, 25, 70, { feed: 'https://feeds.buzzsprout.com/1121972.rss', apple: 1515786216, on: false, note: 'Cal Newport answers listeners' }),
  S('fs', 'Farnam Street', r, 'self', 0.88, 60, 6, { feed: 'https://fs.blog/feed/', note: 'Better decisions, borrowed from others' }),
  S('kp', 'The Knowledge Project', a, 'self strategy', 0.88, 50, 80, { feed: 'https://anchor.fm/s/f6891d6c/podcast/rss', apple: 990149481, note: 'Shane Parrish on how people think' }),
  S('talksmart', 'Think Fast, Talk Smart', a, 'self', 0.86, 50, 24, { feed: 'https://rss.art19.com/think-fast-talk-smart', apple: 1494989268, note: 'Speaking well under pressure' }),
  S('scotty', 'Scott H Young', r, 'self', 0.82, 40, 8, { feed: 'https://www.scotthyoung.com/blog/feed/', note: 'The science of learning hard things' }),
  S('huberman', 'Huberman Lab', a, 'self', 0.74, 40, 120, { feed: 'https://feeds.megaphone.fm/hubermanlab', apple: 1545953110, on: false, note: 'Neuroscience for daily life' }),
  S('lex', 'Lex Fridman Podcast', a, 'ai self', 0.8, 40, 170, { feed: 'https://lexfridman.com/feed/podcast/', apple: 1434243584, on: false, note: 'Very long conversations' }),
];
