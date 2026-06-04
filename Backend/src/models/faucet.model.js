import mongoose from 'mongoose';

const attributeSchema = new mongoose.Schema(
  {
    spout_design:         { type: String },
    spout_type:           { type: String },
    body_type:            { type: String },
    diverter_ways:        { type: String },
    handle_type:          { type: String },
    handle_configuration: { type: String },
    material:             { type: String },
    finish:               { type: String },
    valve_cartridge:      { type: String },
    aerator_type:         { type: String },
    height_in:            { type: Number }
  },
  { _id: false }
);

const faucetSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true
    },

    sku: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true
    },

    brand: {
      type: String,
      required: true,
      trim: true
    },

    description: {
      type: String,
      trim: true
    },

    collectionname: {
      type: String,
      trim: true
    },

    price: {
      type: Number,
      required: true,
      min: 0
    },

    // Product family
    category: {
      type: String,
      default: "Faucets"
    },

    // NEW FIELD
    useCaseCategory: {
      type: String,
      enum: ["Basin", "Bath", "Utility", "Kitchen"],
      trim: true
    },

    mountingType: {
      type: String,
      enum: ["Deck Mounted", "Wall Mounted", "Concealed"]
    },

    isMixture: {
      type: Boolean,
      default: false
    },

    attributes: {
      type: attributeSchema,
      default: {}
    },

    images: {
      type: [String],
      default: []
    }
  },
  {
    timestamps: true
  }
);

const Faucet = mongoose.model('Faucet', faucetSchema);
export default Faucet;