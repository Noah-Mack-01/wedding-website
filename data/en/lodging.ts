import type { Hotel, TransportationInfo } from '../types';

export const transportationInfo: TransportationInfo = {
  shuttleNote:
    'Check with your hotel about shuttle service to and from the airport - many resorts offer this for guests.',
  rentalCarNote:
    'For the most flexibility during your stay, we recommend renting a car at the airport.',
  rentalCarWebsite: 'https://turismousa.rentarauto.com/',
  taxiAirportRate: 'Taxis to and from the airport typically run about $70 USD.',
  taxiVenueRate: 'A taxi to the venue is typically around $20 USD.',
  taxiNegotiationTip:
    'Taxis in the area are not metered, so we recommend agreeing on a fare with your driver before accepting a ride.',
  taxiConciergeTip:
    'We recommend coordinating your taxi pickups and drop-offs with your hotel concierge.',
  rideshareWarning:
    'Uber and Lyft are not available in Playa del Carmen. We recommend using the inDrive app for rides around town; taxis, hotel shuttles, and rental cars are also options.',
};

export const hotels: Hotel[] = [
  {
    id: '5',
    name: 'Hyatt Vivid Playa del Carmen',
    address:
      'Carretera Federal Chetumal-Puerto Juarez Km 298, Playa del Carmen, Q.R. 77710, Mexico',
    phone: '+52 984 877 4400',
    website: 'https://www.resortsbyhyatt.com/Vivid/Vivid-playa-del-carmen',
  },
  {
    id: '7',
    name: 'Hyatt Centric Playa del Carmen',
    address: '10th Ave, Centro, Playa del Carmen, Q.R. 77710, Mexico',
    phone: '+52 984 206 4800',
    website:
      'https://www.hyatt.com/hyatt-centric/canth-hyatt-centric-playa-del-carmen?src=agn_koddi_crp_chico_ppc_21496721925_Conversion_Centric_Google_Search_English_CANTH_PlayaDelCarmen_Paid_Brand_CrossDevice_1x1_google_Koddi-TopUp-Evergreen-Brand_e_hyatt%20centric%20playa%20del%20carmen&gad_source=1&gad_campaignid=21496721925&gclid=Cj0KCQjwk5nVBhDiARIsAHNGqadEhiARlAGPBQnSBPYIApihhZ48h03m5Tu6kAqGAkzKzkdFHEn02wQaAluzEALw_wcB',
  },
  {
    id: '3',
    name: 'Secrets Maroma Beach Riviera Cancun',
    address:
      'Carretera Federal Chetumal-Puerto Juarez Km 306.3, Playa del Carmen, Q.R. 77710, Mexico',
    phone: '+52 998 872 8400',
    website:
      'https://www.hyattinclusivecollection.com/en/resorts-hotels/secrets/mexico/maroma-beach-riviera-cancun/',
  },
  {
    id: '4',
    name: 'Hotel Riu Palace Mexico',
    address: 'Playacar, Playa del Carmen, Q.R. 77710, Mexico',
    phone: '+52 984 877 2000',
    website:
      'https://www.riu.com/en/hotel/mexico/playa-del-carmen/hotel-riu-palace-mexico/',
  },
  {
    id: '1',
    name: 'Hotel Xcaret Mexico',
    address:
      'Carretera Chetumal-Puerto Juarez Km 282, Playa del Carmen, Q.R. 77710, Mexico',
    phone: '+52 998 881 0000',
    website: 'https://www.hotelxcaret.com/',
  },
  {
    id: '6',
    name: 'The Fives Beach Hotel & Residences',
    address: 'Av. Xaman-Ha, Playa del Carmen, Q.R. 77717, Mexico',
    phone: '+52 984 877 2700',
    website: 'https://www.thefiveshotels.com/',
  },
  {
    id: '0',
    name: 'Airbnb',
    address: 'Over 1,000 homes in Playa del Carmen',
    website: 'https://www.airbnb.com/s/Playa-del-Carmen--Mexico/homes?refinement_paths%5B%5D=%2Fhomes&place_id=ChIJYU4t0iNDTo8R3EqrO3gLweg&search_mode=regular_search&channel=EXPLORE&date_picker_type=calendar&checkin=2027-03-11&checkout=2027-03-15',
    logoUrl: '/images/airbnb-favicon.ico',
    brandColor: '#FF5A5F',
  },
];
