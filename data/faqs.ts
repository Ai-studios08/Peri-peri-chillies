export interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

export const contactFaqs: FaqItem[] = [
  {
    id: 'location',
    question: 'Where is Perii Chillies – Ashiyana located?',
    answer:
      'We are located inside Food Park Ashiyana, opposite NABARD, Sector H, LDA Colony, Lucknow, Uttar Pradesh 226012, India.',
  },
  {
    id: 'hours',
    question: 'What are the cafe opening hours?',
    answer:
      'Recorded hours in the business brief are Monday to Sunday, 9:00 AM – 11:00 PM. Please call ahead to confirm on holidays.',
  },
  {
    id: 'booking',
    question: 'How does table reservation work?',
    answer:
      'Our reservation form prepares a structured WhatsApp request with your date, time and group size. Sending the message submits a request — your booking is confirmed once the cafe replies.',
  },
  {
    id: 'seating',
    question: 'Is open-air seating available?',
    answer:
      'Customer review themes in our brief mention open-air seating. You can request open-air seating on the reservation form, subject to availability at the cafe.',
  },
  {
    id: 'celebrations',
    question: 'Can we enquire for birthdays, kitty parties or group get-togethers?',
    answer:
      'Yes! Visit our Celebrations page or select your occasion in the reservation form to send your guest count and timing details directly to the cafe team.',
  },
  {
    id: 'menu-prices',
    question: 'Where can I check confirmed dine-in dishes and prices?',
    answer:
      'The digital menu currently displays illustrative demo items while the owner finalizes the confirmed dine-in menu and prices. Call +91 89350 93569 for today’s full availability.',
  },
];
