/**
 * Timeless pieces, chosen by hand. They work before the first sync and never go stale.
 * [id, title, by, kind, topics, minutes, link or yt:<video id>, why it is here]
 */
const L = [
  // AI
  ['nn', 'But what is a neural network?', '3Blue1Brown', 'video', 'ai', 19, 'yt:aircAruvnKk', 'The clearest first picture of what a network does'],
  ['introllm', 'Intro to large language models', 'Andrej Karpathy', 'video', 'ai', 60, 'yt:zjkBMFhNj_g', 'An hour that replaces fifty explainers'],
  ['transf', 'Transformers, the tech behind LLMs', '3Blue1Brown', 'video', 'ai', 27, 'yt:wjZofJX0v4M', 'See how text becomes vectors and predictions'],
  ['attn', 'Attention in transformers, step by step', '3Blue1Brown', 'video', 'ai', 26, 'yt:eMlx5fFNoYc', 'Queries, keys and values, made visible'],
  ['illus', 'The illustrated transformer', 'Jay Alammar', 'read', 'ai', 20, 'https://jalammar.github.io/illustrated-transformer/', 'Read it beside the attention video'],
  ['deepdive', 'Deep dive into LLMs like ChatGPT', 'Andrej Karpathy', 'video', 'ai', 211, 'yt:7xTGNNLPyMI', 'From raw web text to a reasoning assistant'],
  ['uselm', 'How I use LLMs', 'Andrej Karpathy', 'video', 'ai', 131, 'yt:EWvNQjAaOHw', 'Borrow a practitioner’s daily habits'],
  ['micro', 'Building micrograd: backpropagation from zero', 'Andrej Karpathy', 'video', 'ai', 146, 'yt:VMj-3S1tku0', 'Code along and backprop stops being magic'],
  ['gpt', 'Let’s build GPT from scratch', 'Andrej Karpathy', 'video', 'ai', 116, 'yt:kCc8FmEb1nY', 'You will have written one yourself'],
  ['sw3', 'Software is changing (again)', 'Andrej Karpathy', 'video', 'ai systems', 40, 'yt:LCEmiRjPEtQ', 'What it means when English becomes the language'],
  ['agents', 'Building effective agents', 'Anthropic', 'read', 'ai systems', 18, 'https://www.anthropic.com/engineering/building-effective-agents', 'Workflow or agent? Start with this distinction'],
  ['weng', 'LLM-powered autonomous agents', 'Lilian Weng', 'read', 'ai', 35, 'https://lilianweng.github.io/posts/2023-06-23-agent/', 'Planning, memory and tool use, mapped'],
  ['patterns', 'Patterns for building LLM-based systems', 'Eugene Yan', 'read', 'ai product', 45, 'https://eugeneyan.com/writing/llm-patterns/', 'Evals, RAG, caching, guardrails: when each pays off'],
  ['evals', 'Your AI product needs evals', 'Hamel Husain', 'read', 'ai product', 25, 'https://hamel.dev/blog/posts/evals/', 'The habit that separates demos from products'],
  ['platform', 'Building a generative AI platform', 'Chip Huyen', 'read', 'ai systems', 35, 'https://huyenchip.com/2024/07/25/genai-platform.html', 'Adds one component at a time, with reasons'],
  ['hfcourse', 'The LLM course', 'Hugging Face', 'course', 'ai', 60, 'https://huggingface.co/learn/llm-course/chapter1/1', 'Free and hands-on. Do a chapter per sitting'],
  ['promptg', 'Prompt engineering guide', 'DAIR.AI', 'course', 'ai', 45, 'https://www.promptingguide.ai/', 'A reference to keep open while you build'],

  // Systems
  ['primer', 'The system design primer', 'Donne Martin', 'course', 'systems', 60, 'https://github.com/donnemartin/system-design-primer', 'The whole map in one page. Return to it often'],
  ['scal', 'Scalability, from one server up', 'AlgoMaster', 'read', 'systems', 10, 'https://algomaster.io/learn/system-design/scalability', 'Start here before any design question'],
  ['cap', 'The CAP theorem', 'AlgoMaster', 'read', 'systems', 9, 'https://algomaster.io/learn/system-design/cap-theorem', 'What you give up when the network splits'],
  ['hash', 'Consistent hashing', 'AlgoMaster', 'read', 'systems', 9, 'https://algomaster.io/learn/system-design/consistent-hashing', 'Shows up inside half the systems you use'],
  ['cachest', 'Caching strategies', 'AlgoMaster', 'read', 'systems', 9, 'https://algomaster.io/learn/system-design/caching-strategies', 'Choose one on purpose, not by habit'],
  ['idem', 'Idempotency', 'AlgoMaster', 'read', 'systems', 8, 'https://algomaster.io/learn/system-design/idempotency', 'Why your payment is not taken twice'],
  ['doublepay', 'Avoiding double payments in a distributed system', 'Airbnb Engineering', 'read', 'systems', 14, 'https://medium.com/airbnb-engineering/avoiding-double-payments-in-a-distributed-payments-system-2981f6b070bb', 'Idempotency under real money'],
  ['discord', 'How Discord stores trillions of messages', 'Discord', 'read', 'systems', 13, 'https://discord.com/blog/how-discord-stores-trillions-of-messages', 'A database migration told like a thriller'],
  ['stripeapi', 'Stripe’s payments APIs: the first ten years', 'Stripe', 'read', 'systems product', 18, 'https://stripe.com/blog/payment-api-design', 'How a great API is redesigned without breaking anyone'],
  ['slackrt', 'Real-time messaging', 'Slack Engineering', 'read', 'systems', 10, 'https://slack.engineering/real-time-messaging/', 'What happens in the second after you hit send'],
  ['canvaup', 'Scaling media uploads from zero to 50 million a day', 'Canva Engineering', 'read', 'systems', 12, 'https://www.canva.dev/blog/engineering/from-zero-to-50-million-uploads-per-day-scaling-media-at-canva/', 'Good engineering is often the boring migration'],
  ['upi', 'Design UPI', 'System design interview', 'video', 'systems india finance', 25, 'yt:QpLy0_c_RXk', 'The system you use every day, taken apart'],
  ['bms', 'Design a ticket booking system like BookMyShow', 'System design interview', 'video', 'systems', 35, 'yt:lBAwJgoO3Ek', 'Two people, one seat: a lesson in locking'],
  ['uber', 'Design Uber', 'System design interview', 'video', 'systems', 35, 'yt:umWABit-wbk', 'Geospatial matching under load'],
  ['ratelim', 'Design a rate limiter', 'System design interview', 'video', 'systems', 25, 'yt:mhUQe4BKZXs', 'The best small question to practise first'],
  ['lock', 'How to do distributed locking', 'Martin Kleppmann', 'read', 'systems', 20, 'https://martin.kleppmann.com/2016/02/08/how-to-do-distributed-locking.html', 'A masterclass in arguing about correctness'],
  ['boring', 'Choose boring technology', 'Dan McKinley', 'read', 'systems strategy', 15, 'https://boringtechnology.club/', 'You get about three innovation tokens'],
  ['sre', 'Site reliability engineering', 'Google', 'course', 'systems', 45, 'https://sre.google/sre-book/table-of-contents/', 'Free to read. Begin with error budgets'],
  ['dynamo', 'Dynamo: Amazon’s highly available key-value store', 'DeCandia and others', 'read', 'systems', 60, 'https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf', 'The paper behind a generation of databases'],

  // Product
  ['pvf', 'Product teams vs feature teams', 'Marty Cagan', 'read', 'product', 10, 'https://www.svpg.com/product-vs-feature-teams/', 'Know which one you are joining'],
  ['blackbox', 'Product management mental models for everyone', 'Brandon Chu', 'read', 'product', 14, 'https://blackboxofpm.com/product-management-mental-models-for-everyone-31e7828cb50b', 'A reusable toolkit for product calls'],
  ['ruthless', 'Ruthless prioritization', 'Brandon Chu', 'read', 'product', 12, 'https://blackboxofpm.com/ruthless-prioritization-e4256e3520a9', 'The skill most PMs are hired for'],
  ['speedship', 'The time value of shipping', 'Brandon Chu', 'read', 'product', 9, 'https://blackboxofpm.com/the-time-value-of-shipping-6deaf8d7d565', 'Compounding applies to releases as well'],
  ['sense', 'Finding and fostering great product sense', 'Stay SaaSy', 'read', 'product', 8, 'https://staysaasy.com/product/2023/05/14/product-sense.html', 'Product sense can be trained. Here is how'],
  ['discovery', 'Product discovery basics', 'Teresa Torres', 'read', 'product', 18, 'https://www.producttalk.org/2021/08/product-discovery/', 'Talk to customers every week, with structure'],
  ['shape', 'Shape Up', 'Basecamp', 'course', 'product', 60, 'https://basecamp.com/shapeup', 'Six-week cycles instead of endless backlogs'],
  ['pmf', 'How Superhuman built an engine to find product-market fit', 'First Round Review', 'read', 'product business', 22, 'https://review.firstround.com/how-superhuman-built-an-engine-to-find-product-market-fit/', 'Turns a vague feeling into a number'],
  ['speedhabit', 'Speed as a habit', 'Dave Girouard', 'read', 'product self', 12, 'https://review.firstround.com/speed-as-a-habit/', 'Decide faster without deciding worse'],
  ['garden', 'My product is my garden', 'Herman Martinus', 'read', 'product self', 4, 'https://herman.bearblog.dev/my-product-is-my-garden/', 'A quieter reason to build things'],

  // Design
  ['growthd', 'Product case studies, told as comics', 'Growth.Design', 'course', 'design product', 15, 'https://growth.design/case-studies', 'UX psychology through apps you already use'],
  ['laws', 'Laws of UX', 'Jon Yablonski', 'course', 'design', 20, 'https://lawsofux.com/', 'The psychology principles, one card each'],
  ['heur', 'Ten usability heuristics', 'Nielsen Norman Group', 'read', 'design', 10, 'https://www.nngroup.com/articles/ten-usability-heuristics/', 'Thirty years old and still the best checklist'],
  ['prodguide', 'A comprehensive guide to product design', 'Smashing Magazine', 'read', 'design product', 35, 'https://www.smashingmagazine.com/2018/01/comprehensive-guide-product-design/', 'The full process from problem to test'],
  ['hp', 'Hackers and painters', 'Paul Graham', 'read', 'design self', 20, 'https://www.paulgraham.com/hp.html', 'Making things is one discipline'],

  // Strategy and business
  ['aggr', 'Aggregation theory', 'Ben Thompson', 'read', 'strategy', 12, 'https://stratechery.com/2015/aggregation-theory/', 'Explains Google, Netflix, Uber and Zomato at once'],
  ['porter', 'What is strategy?', 'Michael Porter, HBR', 'read', 'strategy', 45, 'https://hbr.org/1996/11/what-is-strategy', 'Operational excellence is not a strategy'],
  ['five', 'The five competitive forces that shape strategy', 'Michael Porter, HBR', 'read', 'strategy', 40, 'https://hbr.org/2008/01/the-five-competitive-forces-that-shape-strategy', 'Read the original, not the slide about it'],
  ['roger', 'Is the opposite stupid on its face?', 'Roger Martin', 'read', 'strategy', 8, 'https://rogermartin.medium.com/is-or-is-not-the-opposite-stupid-on-its-face-ab635b9c5582', 'A one-line test for fake strategy'],
  ['tensions', 'Seven strategy tensions and misunderstandings', 'Vaughn Tan', 'read', 'strategy', 12, 'https://vaughntan.org/strategy', 'Useful when a plan feels right but isn’t'],
  ['casem', 'What can’t be solved with money?', 'Jason Cohen', 'read', 'strategy business', 8, 'https://longform.asmartbear.com/startup-money/', 'A thought exercise that finds the real constraint'],
  ['ds', 'Do things that don’t scale', 'Paul Graham', 'read', 'business', 18, 'https://www.paulgraham.com/ds.html', 'The most useful startup essay written'],
  ['growth', 'Startup = growth', 'Paul Graham', 'read', 'business', 22, 'https://www.paulgraham.com/growth.html', 'What makes a startup different from a new company'],
  ['howstart', 'How to start a startup, lecture 1', 'Sam Altman and Dustin Moskovitz', 'video', 'business', 45, 'yt:CBYhVcO4WgI', 'Idea, product, team, execution'],

  // Finance
  ['v1', 'Introduction to stock markets', 'Zerodha Varsity', 'course', 'finance', 60, 'https://zerodha.com/varsity/module/introduction-to-stock-markets/', 'Fifteen short chapters. Do two a day'],
  ['v3', 'Fundamental analysis', 'Zerodha Varsity', 'course', 'finance', 60, 'https://zerodha.com/varsity/module/fundamental-analysis/', 'Learn to read an annual report'],
  ['v11', 'Personal finance and mutual funds', 'Zerodha Varsity', 'course', 'finance', 60, 'https://zerodha.com/varsity/module/personalfinance/', 'The module most people should do first'],
  ['vall', 'All Varsity modules', 'Zerodha Varsity', 'course', 'finance', 30, 'https://zerodha.com/varsity/modules/', 'Options, taxation, modelling and sectors'],
  ['dalio', 'How the economic machine works', 'Ray Dalio', 'video', 'finance', 31, 'yt:PHe0bXAIuk0', 'Credit cycles in half an hour'],
  ['housel', 'The psychology of money', 'Morgan Housel', 'read', 'finance self', 30, 'https://collabfund.com/blog/the-psychology-of-money/', 'The essay that became the book'],
  ['buffett', 'Berkshire Hathaway shareholder letters', 'Warren Buffett', 'course', 'finance strategy', 45, 'https://www.berkshirehathaway.com/letters/letters.html', 'Pick any year. Fifty years of clear thinking'],
  ['valu', 'Valuation in four lessons', 'Aswath Damodaran', 'video', 'finance', 70, 'yt:Z5chrxMuBoo', 'Every number needs a story, and the reverse'],

  // Self
  ['great', 'How to do great work', 'Paul Graham', 'read', 'self', 55, 'https://www.paulgraham.com/greatwork.html', 'Long, and worth rereading each year'],
  ['maker', 'Maker’s schedule, manager’s schedule', 'Paul Graham', 'read', 'self', 6, 'https://www.paulgraham.com/makersschedule.html', 'Why one meeting can cost an afternoon'],
  ['hamming', 'You and your research', 'Richard Hamming', 'video', 'self', 45, 'yt:a1zDuOPkMSw', 'What are the important problems in your field?'],
  ['naval', 'How to get rich, without getting lucky', 'Naval Ravikant', 'read', 'self business', 60, 'https://nav.al/rich', 'Specific knowledge, leverage, judgement'],
  ['models', 'Mental models', 'Farnam Street', 'course', 'self strategy', 30, 'https://fs.blog/mental-models/', 'About a hundred lenses. Learn one a day'],
  ['speak', 'How to speak', 'Patrick Winston, MIT', 'video', 'self', 64, 'yt:Unzc731iCUY', 'Will improve every talk you ever give'],
  ['jobs', 'Stanford commencement address', 'Steve Jobs', 'video', 'self', 15, 'yt:UF8uR6Z6KLc', 'Connecting the dots, in fifteen minutes'],
  ['urban', 'Inside the mind of a master procrastinator', 'Tim Urban', 'video', 'self', 14, 'yt:arj7oStGLkU', 'If you just came here from a feed, start with this'],
  ['expert', 'How to be an expert in a changing world', 'Paul Graham', 'read', 'self', 7, 'https://www.paulgraham.com/ecw.html', 'Stay right when the facts keep moving'],
];

export const LIBRARY = L.map(([id, title, by, kind, topics, mins, link, why]) => {
  const yt = link.startsWith('yt:') ? link.slice(3) : null;
  return {
    id: 'lib:' + id, title, by, kind, topics: topics.split(' '), mins, why, evergreen: true, src: 'library',
    yt, url: yt ? 'https://www.youtube.com/watch?v=' + yt : link,
    img: yt ? `https://i.ytimg.com/vi/${yt}/hqdefault.jpg` : null,
  };
});

/** Ordered paths. Each step builds on the one before, which is why these are numbered in the app. */
export const TRACKS = [
  { id: 'llm', topic: 'ai', name: 'Understand modern AI', goal: 'Explain how a language model works, then build with one', steps: 'nn introllm transf attn illus deepdive uselm' },
  { id: 'aieng', topic: 'ai', name: 'Build AI products', goal: 'Ship an AI feature you can trust', steps: 'agents patterns evals platform weng sw3' },
  { id: 'code', topic: 'ai', name: 'Write a GPT yourself', goal: 'Go from one neuron to a working model', steps: 'nn micro transf gpt hfcourse' },
  { id: 'sd', topic: 'systems', name: 'System design foundations', goal: 'Hold your own in a design interview', steps: 'scal cachest hash cap idem ratelim bms uber primer' },
  { id: 'real', topic: 'systems', name: 'How real systems are built', goal: 'Learn from teams that hit the wall first', steps: 'boring upi doublepay discord slackrt canvaup stripeapi lock dynamo' },
  { id: 'pm', topic: 'product', name: 'Think like a product manager', goal: 'Build product sense and decide well', steps: 'pvf blackbox sense discovery ruthless speedship pmf shape' },
  { id: 'ux', topic: 'design', name: 'See design clearly', goal: 'Say why an interface works, or doesn’t', steps: 'heur laws growthd prodguide hp' },
  { id: 'strat', topic: 'strategy', name: 'Strategy for consultants', goal: 'Structure a messy business problem', steps: 'porter roger five aggr tensions casem' },
  { id: 'money', topic: 'finance', name: 'Money from zero', goal: 'Manage your own money, then read a company', steps: 'v11 housel dalio v1 v3 valu buffett' },
  { id: 'start', topic: 'business', name: 'Start something', goal: 'Get from an idea to people who want it', steps: 'howstart ds growth pmf speedhabit casem' },
  { id: 'mind', topic: 'self', name: 'Do work that matters', goal: 'Choose better problems and stay with them', steps: 'urban maker hamming expert speak great' },
].map((t) => ({ ...t, steps: t.steps.split(' ').map((s) => 'lib:' + s) }));
