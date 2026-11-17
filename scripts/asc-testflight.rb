#!/usr/bin/env ruby
# TestFlight setup through the App Store Connect API (standard library only, no credentials printed).
#
#   ruby scripts/asc-testflight.rb status BUNDLE_ID BUILD_NUMBER
#       read-only: app, build processing state, beta texts, review contact, beta groups
#   ruby scripts/asc-testflight.rb setup  BUNDLE_ID BUILD_NUMBER store/testflight.json
#       writes beta texts + review details, creates the external group (public link OFF),
#       adds the build to it and submits it for Beta App Review
#   ruby scripts/asc-testflight.rb public-link BUNDLE_ID GROUP_NAME on|off
#
# Reads ASC_API_KEY_ID, ASC_API_ISSUER_ID and ASC_KEY_PATH from the environment.

require "base64"
require "json"
require "net/http"
require "openssl"
require "uri"

def jwt
  header = { alg: "ES256", kid: ENV.fetch("ASC_API_KEY_ID"), typ: "JWT" }
  now = Time.now.to_i
  payload = { iss: ENV.fetch("ASC_API_ISSUER_ID"), iat: now, exp: now + 600, aud: "appstoreconnect-v1" }
  enc = ->(h) { Base64.urlsafe_encode64(h.to_json, padding: false) }
  input = "#{enc.(header)}.#{enc.(payload)}"
  key = OpenSSL::PKey::EC.new(File.read(ENV.fetch("ASC_KEY_PATH")))
  der = OpenSSL::ASN1.decode(key.sign(OpenSSL::Digest::SHA256.new, input))
  raw = der.value.map { |i| i.value.to_s(2).rjust(32, "\x00") }.join
  "#{input}.#{Base64.urlsafe_encode64(raw, padding: false)}"
end

def api(method, path, body = nil)
  uri = URI("https://api.appstoreconnect.apple.com/v1/#{path}")
  req = { get: Net::HTTP::Get, post: Net::HTTP::Post, patch: Net::HTTP::Patch }.fetch(method).new(uri)
  req["Authorization"] = "Bearer #{jwt}"
  req["Content-Type"] = "application/json"
  req.body = body.to_json if body
  res = Net::HTTP.start(uri.host, uri.port, use_ssl: true) { |http| http.request(req) }
  abort "API #{method.upcase} #{path.split('?').first} failed (#{res.code}): #{res.body}" unless res.is_a?(Net::HTTPSuccess)
  res.body.to_s.empty? ? {} : JSON.parse(res.body)
end

cmd, bundle_id, arg3, arg4 = ARGV
abort "usage: see header" unless cmd && bundle_id
app = api(:get, "apps?#{URI.encode_www_form('filter[bundleId]' => bundle_id)}")["data"].first
abort "No App Store Connect app for #{bundle_id}" unless app
app_id = app["id"]

def build_for(app_id, number)
  api(:get, "builds?#{URI.encode_www_form('filter[app]' => app_id, 'filter[version]' => number)}")["data"].first
end

def mask_email(e) = e.to_s.sub(/^(.).*(@.*)$/, '\1***\2')

case cmd
when "status"
  puts "App: #{app['attributes']['name']} (#{app_id})"
  b = build_for(app_id, arg3)
  puts b ? "Build #{arg3}: #{b['attributes']['processingState']}, expired=#{b['attributes']['expired']}" : "Build #{arg3}: not found"
  locs = api(:get, "apps/#{app_id}/betaAppLocalizations")["data"]
  locs.each { |l| a = l["attributes"]; puts "Beta text #{a['locale']}: description=#{a['description'] ? 'set' : 'empty'}, feedbackEmail=#{a['feedbackEmail'] ? 'set' : 'empty'}, privacy=#{a['privacyPolicyUrl'] || 'empty'}" }
  puts "Beta text: none" if locs.empty?
  d = api(:get, "apps/#{app_id}/betaAppReviewDetail")["data"]["attributes"]
  puts "Review contact: name=#{[d['contactFirstName'], d['contactLastName']].compact.join(' ').empty? ? 'empty' : 'set'}, phone=#{d['contactPhone'] ? 'set' : 'empty'}, email=#{d['contactEmail'] ? mask_email(d['contactEmail']) : 'empty'}, demoAccountRequired=#{d['demoAccountRequired']}"
  api(:get, "apps/#{app_id}/betaGroups")["data"].each do |g|
    a = g["attributes"]
    puts "Group: #{a['name']} internal=#{a['isInternalGroup']} publicLink=#{a['publicLinkEnabled']}"
  end
when "setup"
  cfg = JSON.parse(File.read(arg4))
  b = build_for(app_id, arg3) or abort "Build #{arg3} not found"
  abort "Build #{arg3} is #{b['attributes']['processingState']}, not VALID yet" unless b["attributes"]["processingState"] == "VALID"

  # Beta App Information (en-US)
  attrs = { description: cfg["description"], feedbackEmail: cfg["feedbackEmail"], privacyPolicyUrl: cfg["privacyPolicyUrl"] }.compact
  loc = api(:get, "apps/#{app_id}/betaAppLocalizations")["data"].find { |l| l["attributes"]["locale"] == "en-US" }
  if loc
    api(:patch, "betaAppLocalizations/#{loc['id']}", { data: { type: "betaAppLocalizations", id: loc["id"], attributes: attrs } })
  else
    api(:post, "betaAppLocalizations", { data: { type: "betaAppLocalizations", attributes: attrs.merge(locale: "en-US"), relationships: { app: { data: { type: "apps", id: app_id } } } } })
  end
  puts "Beta description, feedback email, privacy URL: set"

  # Beta App Review details (only fields given in the config; existing contact data is kept)
  detail = api(:get, "apps/#{app_id}/betaAppReviewDetail")["data"]
  review = { notes: cfg["reviewNotes"], demoAccountRequired: false }
  %w[contactFirstName contactLastName contactPhone contactEmail].each { |k| review[k] = cfg[k] if cfg[k] }
  api(:patch, "betaAppReviewDetails/#{detail['id']}", { data: { type: "betaAppReviewDetails", id: detail["id"], attributes: review } })
  puts "Review notes + contact: set"

  # What to Test for this build (en-US)
  bl = api(:get, "builds/#{b['id']}/betaBuildLocalizations")["data"].find { |l| l["attributes"]["locale"] == "en-US" }
  if bl
    api(:patch, "betaBuildLocalizations/#{bl['id']}", { data: { type: "betaBuildLocalizations", id: bl["id"], attributes: { whatsNew: cfg["whatToTest"] } } })
  else
    api(:post, "betaBuildLocalizations", { data: { type: "betaBuildLocalizations", attributes: { locale: "en-US", whatsNew: cfg["whatToTest"] }, relationships: { build: { data: { type: "builds", id: b["id"] } } } } })
  end
  puts "What to Test: set"

  # External group, public link OFF until Simon says go
  name = cfg["groupName"]
  g = api(:get, "apps/#{app_id}/betaGroups")["data"].find { |x| x["attributes"]["name"] == name }
  g ||= api(:post, "betaGroups", { data: { type: "betaGroups", attributes: { name: name, publicLinkEnabled: false }, relationships: { app: { data: { type: "apps", id: app_id } } } } })["data"]
  api(:post, "betaGroups/#{g['id']}/relationships/builds", { data: [{ type: "builds", id: b["id"] }] })
  puts "Group '#{name}': build #{arg3} added (public link off)"

  # Submit for Beta App Review
  sub = api(:post, "betaAppReviewSubmissions", { data: { type: "betaAppReviewSubmissions", relationships: { build: { data: { type: "builds", id: b["id"] } } } } })
  puts "Submitted for Beta App Review: #{sub['data']['attributes']['betaReviewState']}"
when "public-link"
  g = api(:get, "apps/#{app_id}/betaGroups")["data"].find { |x| x["attributes"]["name"] == arg3 } or abort "No group #{arg3}"
  res = api(:patch, "betaGroups/#{g['id']}", { data: { type: "betaGroups", id: g["id"], attributes: { publicLinkEnabled: arg4 == "on", publicLinkLimitEnabled: false } } })
  puts "Public link #{arg4}: #{res['data']['attributes']['publicLink']}"
else
  abort "unknown command #{cmd}"
end
