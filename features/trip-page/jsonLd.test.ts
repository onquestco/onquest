import { describe, expect, it } from 'vitest';
import { goaTrip } from '@/lib/demo/goaTrip';
import { serializeJsonLd, tripBreadcrumbJsonLd, tripJsonLd } from './jsonLd';

describe('tripJsonLd', () => {
  const data = tripJsonLd(goaTrip);

  it('describes the trip as a blog post by the traveler', () => {
    expect(data['@type']).toBe('BlogPosting');
    expect(data.headline).toBe(goaTrip.title);
    expect(data.author.name).toBe('Alex Morgan');
  });

  it('lists every place in order', () => {
    const items = data.about.itinerary.itemListElement;
    expect(items).toHaveLength(goaTrip.places.length);
    expect(items[0]).toMatchObject({ position: 1, item: { name: 'Panjim' } });
  });

  it('leaves out non-http images such as demo data URIs', () => {
    expect(data.image).toBeUndefined();
  });
});

describe('tripBreadcrumbJsonLd', () => {
  const trip = {
    ...goaTrip,
    title: 'My </script> Goa',
    url: 'https://onquest.in/@riya/my-goa',
    traveler: { ...goaTrip.traveler, handle: 'riya', profileUrl: 'https://onquest.in/@riya' },
  };

  it('is Home → @handle → title', () => {
    const items = tripBreadcrumbJsonLd(trip).itemListElement;
    expect(items.map((item) => [item.position, item.name, item.item])).toEqual([
      [1, 'OnQuest', expect.any(String)],
      [2, '@riya', 'https://onquest.in/@riya'],
      [3, 'My </script> Goa', 'https://onquest.in/@riya/my-goa'],
    ]);
  });

  it('skips the profile step when there is no profile (the /demo sample)', () => {
    expect(tripBreadcrumbJsonLd(goaTrip).itemListElement.map((item) => item.position)).toEqual([1, 2]);
  });

  it('escapes "<" in the title once serialized', () => {
    expect(serializeJsonLd(tripBreadcrumbJsonLd(trip))).not.toContain('<');
  });
});

describe('serializeJsonLd', () => {
  it('cannot be broken out of with a closing script tag', () => {
    const json = serializeJsonLd({ headline: '</script><script>alert(1)</script>' });
    expect(json).not.toContain('</script>');
    expect(JSON.parse(json).headline).toBe('</script><script>alert(1)</script>');
  });
});
